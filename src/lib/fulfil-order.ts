// Shared by every payment provider once a payment is verified: mark the order
// paid + grant the courses (one DB transaction, idempotent) and send the
// receipt the first time only.
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendReceiptEmail } from "@/lib/email-server";
import { flagDuplicatePayment } from "@/lib/duplicate-payment";
import { SITE_URL } from "@/lib/site";
import type { ShippingAddress } from "@/lib/shipping";

type FulfilRow = {
  course_id: number;
  course_title: string;
  price: number;
  was_already_paid: boolean;
};

export type FulfilResult = { ok: true; alreadyPaid: boolean } | { ok: false; error: unknown };

export async function fulfilPaidOrder(
  admin: SupabaseClient,
  order: { id: string; user_id: string; total_amount: number },
  tag = "payment"
): Promise<FulfilResult> {
  const { data: rows, error: rpcErr } = await admin.rpc("fulfill_paid_order", {
    p_order_id: order.id,
  });
  if (rpcErr) {
    console.error(`[${tag}] fulfill_paid_order failed`, rpcErr);
    return { ok: false, error: rpcErr };
  }

  const items = (rows as FulfilRow[] | null) ?? [];
  const alreadyPaid = items[0]?.was_already_paid ?? false;
  if (!alreadyPaid) {
    await sendReceipt(admin, order, items, tag);
    // Paid for something this student already paid for? Flag it for a refund.
    await flagDuplicatePayment(admin, order, tag);
  }
  return { ok: true, alreadyPaid };
}

async function sendReceipt(
  admin: SupabaseClient,
  order: { id: string; user_id: string; total_amount: number },
  items: FulfilRow[],
  tag: string
) {
  try {
    const { data: profile } = await admin
      .from("profiles")
      .select("full_name, email")
      .eq("id", order.user_id)
      .maybeSingle();
    const recipient = profile?.email;
    if (!recipient) {
      console.warn(`[${tag}] no email for user, skipping receipt`, order.user_id);
      return;
    }
    // Book lines and the delivery address aren't in the RPC result.
    const [{ data: bookRows }, { data: shippingRow }] = await Promise.all([
      admin
        .from("order_items")
        .select("course_id, book_title, book_price, book_qty, book_only")
        .eq("order_id", order.id)
        .gt("book_qty", 0),
      admin.from("orders").select("shipping_address").eq("id", order.id).maybeSingle(),
    ]);
    const bookByCourse = new Map(
      ((bookRows ?? []) as { course_id: number; book_title: string; book_price: number; book_qty: number; book_only: boolean }[]).map(
        (b) => [b.course_id, b]
      )
    );
    await sendReceiptEmail({
      to: recipient,
      customerName: profile?.full_name ?? "",
      orderId: order.id,
      totalAmount: order.total_amount,
      paidAt: new Date().toISOString(),
      items: items.map((i) => {
        const book = bookByCourse.get(i.course_id);
        return {
          course_id: i.course_id,
          course_title: i.course_title,
          price: i.price,
          book: book ? { title: book.book_title, price: book.book_price, qty: book.book_qty } : null,
          bookOnly: book?.book_only ?? false,
        };
      }),
      shippingAddress: (shippingRow?.shipping_address as ShippingAddress | null) ?? null,
      siteUrl: SITE_URL,
    });
  } catch (e) {
    console.error(`[${tag}] receipt email error (non-fatal)`, e);
  }
}
