// POST /api/admin/shipping/tracking
//   { items: [{ order_id, tracking }], replace?: boolean }
// Attaches carrier tracking numbers to paid book orders that are still
// "รอจัดของ" or "จัดของ". The delivery status does NOT change here — the
// admin confirms "จัดส่ง" separately. Without `replace`, an order that already
// has a different number is refused. Admin only.
import { NextResponse } from "next/server";
import { requireAdmin, UUID_RE } from "@/lib/admin-route";
import { normalizeTracking } from "@/lib/flash";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

const MAX_ITEMS = 2000;

type Result = { order_id: string; ok: boolean; error?: string };

const ERR = {
  bad: "ข้อมูลไม่ถูกต้อง",
  not_found: "ไม่พบคำสั่งซื้อหนังสือที่ชำระแล้ว",
  wrong_status: "ส่งออกไปแล้วหรือยกเลิกแล้ว แก้เลขไม่ได้",
  has_other: "มีเลขพัสดุอื่นอยู่แล้ว",
  taken: "เลขพัสดุนี้ถูกใช้กับคำสั่งซื้ออื่นแล้ว",
  db: "บันทึกไม่สำเร็จ",
};

export async function POST(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin } = authed;

  let body: { items?: unknown; replace?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > MAX_ITEMS) {
    return NextResponse.json({ error: "invalid_items", message: ERR.bad }, { status: 400 });
  }
  const replace = body.replace === true;

  const items = (body.items as { order_id?: unknown; tracking?: unknown }[]).map((it) => ({
    order_id: typeof it?.order_id === "string" && UUID_RE.test(it.order_id) ? it.order_id : null,
    tracking: typeof it?.tracking === "string" ? normalizeTracking(it.tracking) : null,
  }));

  const ids = [...new Set(items.map((i) => i.order_id).filter(Boolean))] as string[];
  const { data: orders, error } = await admin
    .from("orders")
    .select("id, status, shipping_address, shipping_status, tracking_number")
    .in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  if (error) {
    console.error("[admin/shipping/tracking] load failed", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  const byId = new Map((orders ?? []).map((o) => [o.id as string, o]));

  const results: Result[] = [];
  let saved = 0;
  for (const it of items) {
    if (!it.order_id || !it.tracking) {
      results.push({ order_id: it.order_id ?? "", ok: false, error: ERR.bad });
      continue;
    }
    const o = byId.get(it.order_id);
    if (!o || o.status !== "paid" || !o.shipping_address) {
      results.push({ order_id: it.order_id, ok: false, error: ERR.not_found });
      continue;
    }
    if (o.tracking_number === it.tracking) {
      results.push({ order_id: it.order_id, ok: true });
      continue;
    }
    if (!["pending", "packing"].includes(o.shipping_status as string)) {
      results.push({ order_id: it.order_id, ok: false, error: ERR.wrong_status });
      continue;
    }
    if (o.tracking_number && !replace) {
      results.push({ order_id: it.order_id, ok: false, error: ERR.has_other });
      continue;
    }
    const { error: upErr } = await admin
      .from("orders")
      .update({
        tracking_number: it.tracking,
        shipping_carrier: "flash",
        tracking_updated_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", it.order_id)
      .in("shipping_status", ["pending", "packing"]);
    if (upErr) {
      const taken = upErr.code === "23505";
      if (!taken) console.error("[admin/shipping/tracking] update failed", upErr);
      results.push({ order_id: it.order_id, ok: false, error: taken ? ERR.taken : ERR.db });
      continue;
    }
    saved++;
    results.push({ order_id: it.order_id, ok: true });
  }

  await logAdminAction(admin, authed.user.id, {
    action: "shipping.tracking",
    details: { requested: items.length, saved, replace },
  });
  return NextResponse.json({ results, saved, failed: results.filter((r) => !r.ok).length });
}
