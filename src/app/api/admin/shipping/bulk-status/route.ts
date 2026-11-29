// POST /api/admin/shipping/bulk-status  { ids: uuid[], status, note? }
// Moves many book orders to one delivery status in a single call (e.g.
// "จัดของ" for a batch, or "จัดส่ง" once tracking numbers are in). Each order
// is checked on its own by admin_set_shipping_status; "จัดส่ง" needs a
// tracking number. Admin only.
import { NextResponse } from "next/server";
import { requireAdmin, UUID_RE } from "@/lib/admin-route";
import { SHIPPING_STATUSES, SHIPPING_STATUS_LABEL, type ShippingStatus } from "@/lib/shipping-status";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

const REASONS: Record<string, string> = {
  tracking_required: "ยังไม่มีเลขพัสดุ",
  order_not_paid: "ยังไม่ได้ชำระเงิน",
  order_has_no_shipping: "ไม่มีหนังสือที่ต้องส่ง",
  order_not_found: "ไม่พบคำสั่งซื้อ",
};

export async function POST(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin } = authed;

  let body: { ids?: unknown; status?: unknown; note?: unknown; scope?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const status = typeof body.status === "string" ? body.status : "";
  let ids = Array.isArray(body.ids) ? [...new Set(body.ids.filter((x): x is string => typeof x === "string" && UUID_RE.test(x)))] : [];
  // "Ship everything packed that already has a tracking number" — the ids are
  // looked up here, across every page of the list.
  if (body.scope === "packing_with_tracking" && status === "shipping") {
    const { data, error } = await admin
      .from("orders")
      .select("id")
      .eq("status", "paid")
      .eq("shipping_status", "packing")
      .not("tracking_number", "is", null)
      .limit(500);
    if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });
    ids = (data ?? []).map((o) => o.id as string);
  }
  if (ids.length === 0 || ids.length > 500) {
    return NextResponse.json({ error: "invalid_ids", message: "เลือกคำสั่งซื้อ 1–500 รายการ" }, { status: 400 });
  }
  if (!(SHIPPING_STATUSES as readonly string[]).includes(status)) {
    return NextResponse.json({ error: "invalid_status", message: "สถานะไม่ถูกต้อง" }, { status: 400 });
  }
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : "";

  const { data, error } = await admin.rpc("admin_set_shipping_status_many", {
    p_order_ids: ids,
    p_status: status,
    p_admin_id: authed.user.id,
    p_note: note || null,
  });
  if (error) {
    console.error("[admin/shipping/bulk-status] failed", error);
    return NextResponse.json({ error: "db_error", message: "บันทึกไม่สำเร็จ กรุณาลองใหม่" }, { status: 500 });
  }
  const rows = (data ?? []) as { order_id: string; ok: boolean; error: string | null }[];
  const failed = rows
    .filter((r) => !r.ok)
    .map((r) => {
      const key = Object.keys(REASONS).find((k) => r.error?.includes(k));
      return { order_id: r.order_id, reason: key ? REASONS[key] : "บันทึกไม่สำเร็จ" };
    });

  await logAdminAction(admin, authed.user.id, {
    action: "shipping.status_bulk",
    details: { to: status, requested: ids.length, ok: rows.length - failed.length },
  });
  return NextResponse.json({
    ok: rows.length - failed.length,
    failed,
    label: SHIPPING_STATUS_LABEL[status as ShippingStatus],
  });
}
