import { NextResponse } from "next/server";
import { authenticateRequest, adminClient } from "@/lib/auth-server";
import { omise } from "@/lib/omise-server";
import { courses as staticCourses } from "@/lib/data";
import { rateLimit } from "@/lib/rate-limit";
import { isStaticCourseOnSale } from "@/lib/sale-policy";
import { BOOK_COLUMNS, buildLines, orderTotal, type CourseBook, type PricedLine } from "@/lib/books";
import { validateShipping, type ShippingAddress } from "@/lib/shipping";
import { hasNameParts } from "@/lib/person-name";
import { activePaymentProvider, STRIPE_QR_LIFETIME_MS } from "@/lib/payments";
import { stripe } from "@/lib/stripe-server";

export const runtime = "nodejs";

// Each checkout creates a real Omise charge + DB rows, so cap how fast a single
// user can trigger it. 8 per minute is far above any legitimate flow.
const CHECKOUT_LIMIT = 8;
const CHECKOUT_WINDOW_MS = 60_000;

// A double-click or a resubmit within this window gets the still-unpaid order
// that was just created instead of a second order + second QR.
const REUSE_PENDING_MS = 10 * 60_000;

type Body = {
  items: Array<{
    id: number;
    withBook?: boolean;
  }>;
  shipping?: unknown;
};

type PricedItem = { id: number; title: string; price: number };

// Resolve price + title for every cart item server-side (never trust the
// client). Static courses resolve with no network but must be on sale
// (src/lib/sale-policy.ts); all DB courses are fetched in ONE round-trip via
// .in(), and only PUBLISHED courses are sellable so a draft id can't be
// checked out.
async function priceItems(
  ids: number[]
): Promise<
  | { ok: true; items: PricedItem[] }
  | { ok: false; missingId: number }
> {
  const staticById = new Map(staticCourses.map((c) => [c.id, c]));
  const resolved = new Map<number, PricedItem>();
  const dbIds: number[] = [];

  for (const id of ids) {
    const s = staticById.get(id);
    if (s) {
      if (!isStaticCourseOnSale(id)) return { ok: false, missingId: id };
      resolved.set(id, { id, title: s.title, price: s.price });
    } else if (id >= 100) {
      dbIds.push(id);
    } else {
      return { ok: false, missingId: id };
    }
  }

  if (dbIds.length > 0) {
    const { data } = await adminClient()
      .from("courses")
      .select("id, title, price")
      .in("id", dbIds)
      .eq("is_published", true);
    const dbById = new Map(
      (data ?? []).map((r) => [r.id as number, r])
    );
    for (const id of dbIds) {
      const row = dbById.get(id);
      if (!row || typeof row.price !== "number") {
        return { ok: false, missingId: id };
      }
      resolved.set(id, {
        id,
        title: (row.title as string) ?? "คอร์ส",
        price: row.price as number,
      });
    }
  }

  // Preserve cart order; resolved is keyed by unique id so duplicates collapse.
  const items: PricedItem[] = [];
  const seen = new Set<number>();
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    items.push(resolved.get(id)!);
  }
  return { ok: true, items };
}

// Same items, same book choices and same address as an unpaid order created a
// moment ago → that order (and its QR) is reused instead of charging twice.
function itemSignature(items: { courseId: number; bookQty: number }[], shipping: unknown): string {
  const list = items
    .map((i) => `${i.courseId}:${i.bookQty}`)
    .sort()
    .join(",");
  return `${list}|${shipping ? JSON.stringify(shipping) : ""}`;
}

export async function POST(req: Request) {
  const authed = await authenticateRequest(req);
  if (!authed) {
    return NextResponse.json(
      { error: "unauthorized", message: "กรุณาเข้าสู่ระบบ" },
      { status: 401 }
    );
  }
  const { user, supabase } = authed;

  // Throttle per authenticated user.
  const limit = rateLimit(`checkout:${user.id}`, CHECKOUT_LIMIT, CHECKOUT_WINDOW_MS);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "rate_limited", message: "ทำรายการถี่เกินไป กรุณารอสักครู่" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
    );
  }

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  // Receipts and book shipping need the buyer's real name (see /complete-profile).
  const { data: buyer } = await adminClient()
    .from("profiles")
    .select("first_name, last_name")
    .eq("id", user.id)
    .maybeSingle();
  if (!hasNameParts(buyer)) {
    return NextResponse.json(
      { error: "profile_incomplete", message: "กรุณากรอกชื่อและนามสกุลในหน้าโปรไฟล์ก่อนสั่งซื้อ" },
      { status: 400 }
    );
  }

  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 20) {
    return NextResponse.json(
      { error: "empty_cart", message: "ตะกร้าว่างเปล่า" },
      { status: 400 }
    );
  }
  const ids = body.items.map((i) => Number(i?.id));
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const withBook = new Set(
    body.items.filter((i) => i?.withBook === true).map((i) => Number(i.id))
  );

  // Look up price and title server-side — never trust anything priced by the client
  const priced = await priceItems(ids);
  if (!priced.ok) {
    return NextResponse.json(
      {
        error: "course_not_found",
        message: "มีคอร์สที่ปิดการขายแล้วหรือไม่พบอยู่ในรายการ กรุณานำออกแล้วลองใหม่",
        courseId: priced.missingId,
      },
      { status: 400 }
    );
  }
  const admin = adminClient();

  // Books are priced from public.course_books on the server, and must be on
  // sale for that exact course.
  const books = new Map<number, CourseBook>();
  if (withBook.size > 0) {
    const { data, error } = await admin
      .from("course_books")
      .select(BOOK_COLUMNS)
      .in("course_id", [...withBook]);
    if (error) {
      console.error("[checkout] failed to load books", error);
      return NextResponse.json(
        { error: "db_error", message: "เกิดข้อผิดพลาด กรุณาลองใหม่" },
        { status: 500 }
      );
    }
    for (const b of (data ?? []) as CourseBook[]) books.set(b.course_id, b);
  }
  const built = buildLines(priced.items, withBook, books);
  if (!built.ok) {
    return NextResponse.json(
      {
        error: "book_unavailable",
        message: "หนังสือของคอร์สนี้ยังไม่เปิดจำหน่าย กรุณาเลือกแบบไม่รับหนังสือ",
        courseId: built.unavailableBookFor,
      },
      { status: 400 }
    );
  }
  const lines: PricedLine[] = built.lines;

  // A book has to be delivered: no valid address, no order and no QR.
  let shipping: ShippingAddress | null = null;
  if (lines.some((l) => l.book)) {
    const checked = validateShipping(body.shipping);
    if (!checked.ok) {
      return NextResponse.json(
        {
          error: "shipping_invalid",
          message: "กรุณากรอกที่อยู่จัดส่งให้ครบถ้วน",
          fields: checked.errors,
        },
        { status: 400 }
      );
    }
    shipping = checked.value;
  }

  // Reject courses the user already owns so they can't be charged twice for the
  // same course (the grant is idempotent, so a second purchase = paying for
  // nothing). RLS scopes this to the user's own entitlements.
  const { data: owned } = await supabase
    .from("user_courses")
    .select("course_id")
    .in(
      "course_id",
      lines.map((l) => l.courseId)
    );
  if (owned && owned.length > 0) {
    const ownedIds = new Set(owned.map((o) => o.course_id as number));
    const dup = lines.find((l) => ownedIds.has(l.courseId));
    return NextResponse.json(
      {
        error: "already_owned",
        message: `คุณมีคอร์ส "${dup?.courseTitle ?? ""}" อยู่แล้ว`,
      },
      { status: 409 }
    );
  }

  const totalSatang = orderTotal(lines) * 100;

  if (totalSatang < 2000) {
    // Omise minimum: 20 THB
    return NextResponse.json(
      { error: "amount_too_low", message: "ยอดชำระต่ำกว่าขั้นต่ำ (20 บาท)" },
      { status: 400 }
    );
  }

  const provider = activePaymentProvider();

  // Reuse an identical unpaid order from the last few minutes (double click,
  // resubmit, back button) rather than creating a second order and charge.
  const signature = itemSignature(
    lines.map((l) => ({ courseId: l.courseId, bookQty: l.book?.qty ?? 0 })),
    shipping
  );
  const { data: recent } = await admin
    .from("orders")
    .select("id, total_amount, shipping_address, expires_at, order_items(course_id, book_qty)")
    .eq("user_id", user.id)
    .eq("status", "pending")
    .not("qr_image_url", "is", null)
    // Only reuse a QR from the provider currently in use.
    .eq("payment_provider", provider)
    .gte("created_at", new Date(Date.now() - REUSE_PENDING_MS).toISOString())
    .order("created_at", { ascending: false })
    .limit(5);
  for (const o of recent ?? []) {
    const stillValid =
      !o.expires_at || new Date(o.expires_at as string).getTime() > Date.now() + 60_000;
    const rows = (o.order_items ?? []) as { course_id: number; book_qty: number }[];
    const sig = itemSignature(
      rows.map((r) => ({ courseId: r.course_id, bookQty: r.book_qty })),
      o.shipping_address
    );
    if (stillValid && o.total_amount === totalSatang && sig === signature) {
      return NextResponse.json({ orderId: o.id, amount: totalSatang, reused: true });
    }
  }

  // 1. Insert order (status=pending). Orders are written by the server only —
  //    students can just read their own — with the user id from the verified
  //    session and the shipping address as a snapshot taken now.
  const { data: orderRow, error: orderErr } = await admin
    .from("orders")
    .insert({
      user_id: user.id,
      total_amount: totalSatang,
      currency: "THB",
      status: "pending",
      payment_method: "promptpay",
      payment_provider: provider,
      shipping_address: shipping,
    })
    .select()
    .single();

  if (orderErr || !orderRow) {
    console.error("[checkout] failed to insert order", orderErr);
    return NextResponse.json(
      { error: "db_error", message: "เกิดข้อผิดพลาด กรุณาลองใหม่" },
      { status: 500 }
    );
  }

  // 2. Insert line items using server-verified prices (satang)
  const itemRows = lines.map((l) => ({
    order_id: orderRow.id,
    course_id: l.courseId,
    course_title: l.courseTitle,
    price: l.coursePrice * 100,
    book_title: l.book?.title ?? null,
    book_price: l.book ? l.book.price * 100 : 0,
    book_qty: l.book?.qty ?? 0,
  }));
  const { error: itemsErr } = await admin.from("order_items").insert(itemRows);
  if (itemsErr) {
    console.error("[checkout] failed to insert items", itemsErr);
    // Best effort cleanup
    await admin.from("orders").delete().eq("id", orderRow.id);
    return NextResponse.json(
      { error: "db_error", message: "เกิดข้อผิดพลาด กรุณาลองใหม่" },
      { status: 500 }
    );
  }

  // Remember the address so the next checkout can prefill it (the student
  // still reviews it every time). Non-fatal.
  if (shipping) {
    const { error: saveErr } = await admin
      .from("user_shipping_addresses")
      .upsert({ user_id: user.id, address: shipping, updated_at: new Date().toISOString() });
    if (saveErr) console.warn("[checkout] could not save address", saveErr);
  }

  // 3a. Stripe PromptPay: a PaymentIntent confirmed with PromptPay returns the
  // QR straight away. Idempotency key = order id, so a retry can't double-charge.
  if (provider === "stripe") {
    try {
      const pi = await stripe().paymentIntents.create(
        {
          amount: totalSatang,
          currency: "thb",
          // PromptPay is turned on in the Stripe Dashboard; no redirect methods.
          automatic_payment_methods: { enabled: true, allow_redirects: "never" },
          payment_method_data: {
            type: "promptpay",
            billing_details: { email: user.email ?? undefined },
          },
          confirm: true,
          description: `Warit Biology order ${orderRow.id}`,
          metadata: { order_id: orderRow.id, user_id: user.id },
        },
        { idempotencyKey: `order-${orderRow.id}` }
      );
      const qr = pi.next_action?.promptpay_display_qr_code;
      if (!qr?.image_url_png) throw new Error(`no PromptPay QR (status ${pi.status})`);

      await admin
        .from("orders")
        .update({
          stripe_payment_intent_id: pi.id,
          qr_image_url: qr.image_url_png,
          expires_at: new Date(Date.now() + STRIPE_QR_LIFETIME_MS).toISOString(),
        })
        .eq("id", orderRow.id);

      return NextResponse.json({ orderId: orderRow.id, amount: totalSatang });
    } catch (e) {
      const message = e instanceof Error ? e.message : "unknown";
      console.error("[checkout] stripe error", message);
      await admin.from("orders").update({ status: "failed" }).eq("id", orderRow.id);
      return NextResponse.json(
        { error: "payment_error", message: "สร้าง QR ชำระเงินไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" },
        { status: 502 }
      );
    }
  }

  // 3b. Create Omise PromptPay charge.
  // (omise SDK types are outdated and don't model the inline `source` field, so we cast.)
  try {
    const chargeRequest = {
      amount: totalSatang,
      currency: "thb",
      source: { type: "promptpay" },
      metadata: {
        order_id: orderRow.id,
        user_id: user.id,
      },
    };
    const charge = await omise.charges.create(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      chargeRequest as any
    );

    // Surface QR + expiry back to the client
    const qrImageUrl =
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (charge as any)?.source?.scannable_code?.image?.download_uri ?? null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const chargeExpiresAt = (charge as any)?.expires_at ?? null;

    await admin
      .from("orders")
      .update({
        omise_charge_id: charge.id,
        qr_image_url: qrImageUrl,
        expires_at: chargeExpiresAt,
      })
      .eq("id", orderRow.id);

    return NextResponse.json({
      orderId: orderRow.id,
      chargeId: charge.id,
      amount: totalSatang,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    console.error("[checkout] omise error", message);
    // Mark order as failed so user sees the right state
    await admin
      .from("orders")
      .update({ status: "failed" })
      .eq("id", orderRow.id);
    return NextResponse.json(
      { error: "omise_error", message },
      { status: 502 }
    );
  }
}
