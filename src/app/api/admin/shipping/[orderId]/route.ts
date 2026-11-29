// PATCH /api/admin/shipping/[orderId]  { status, note? }
// Change a paid book order's delivery status. The status update and its
// history row are written together by admin_set_shipping_status. Admin only.
import { NextResponse } from "next/server";
import { requireAdmin, UUID_RE } from "@/lib/admin-route";
import { SHIPPING_STATUSES } from "@/lib/admin-shipping";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

const ERRORS: Record<string, [number, string]> = {
  order_not_found: [404, "ไม่พบคำสั่งซื้อ"],
  order_has_no_shipping: [400, "คำสั่งซื้อนี้ไม่มีหนังสือที่ต้องจัดส่ง"],
  order_not_paid: [400, "คำสั่งซื้อนี้ยังไม่ได้ชำระเงิน"],
  invalid_status: [400, "สถานะไม่ถูกต้อง"],
  tracking_required: [400, "ต้องมีเลขพัสดุก่อนเปลี่ยนเป็น “จัดส่ง”"],
  not_shipped: [400, "ตั้งเป็น “ตีกลับ” ได้เฉพาะพัสดุที่จัดส่งแล้ว"],
};

export async function PATCH(req: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { orderId } = await params;
  if (!UUID_RE.test(orderId)) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  let body: { status?: unknown; note?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const status = typeof body.status === "string" ? body.status : "";
  if (!(SHIPPING_STATUSES as readonly string[]).includes(status)) {
    return NextResponse.json({ error: "invalid_status", message: ERRORS.invalid_status[1] }, { status: 400 });
  }
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : null;

  const { data, error } = await authed.admin.rpc("admin_set_shipping_status", {
    p_order_id: orderId,
    p_status: status,
    p_admin_id: authed.user.id,
    p_note: note || null,
  });
  if (error) {
    const known = Object.keys(ERRORS).find((k) => error.message?.includes(k));
    if (known) {
      const [code, message] = ERRORS[known];
      return NextResponse.json({ error: known, message }, { status: code });
    }
    console.error("[admin/shipping] status update failed", error);
    return NextResponse.json({ error: "db_error", message: "บันทึกไม่สำเร็จ กรุณาลองใหม่" }, { status: 500 });
  }
  await logAdminAction(authed.admin, authed.user.id, {
    action: "shipping.status",
    targetType: "order",
    targetId: orderId,
    details: { to: status, note: note || null },
  });
  return NextResponse.json({ ok: true, status: data });
}
