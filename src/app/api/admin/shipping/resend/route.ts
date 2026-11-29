// POST /api/admin/shipping/resend  { ids: uuid[], note? }
// Re-sends returned ("ตีกลับ") book orders: each goes back to "จัดของ" with its
// old tracking number archived, ready for the next Flash file and a new
// tracking number. Admin only.
import { NextResponse } from "next/server";
import { requireAdmin, UUID_RE } from "@/lib/admin-route";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin } = authed;

  let body: { ids?: unknown; note?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const ids = Array.isArray(body.ids)
    ? [...new Set(body.ids.filter((x): x is string => typeof x === "string" && UUID_RE.test(x)))]
    : [];
  if (ids.length === 0 || ids.length > 200) {
    return NextResponse.json({ error: "invalid_ids", message: "เลือกคำสั่งซื้อ 1–200 รายการ" }, { status: 400 });
  }
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 300) : "";

  let ok = 0;
  const failed: { order_id: string; reason: string }[] = [];
  for (const id of ids) {
    const { error } = await admin.rpc("admin_resend_shipment", {
      p_order_id: id,
      p_admin_id: authed.user.id,
      p_note: note || null,
    });
    if (error) {
      failed.push({
        order_id: id,
        reason: error.message?.includes("not_returned") ? "ไม่ได้อยู่ในสถานะตีกลับ" : "บันทึกไม่สำเร็จ",
      });
    } else ok++;
  }

  await logAdminAction(admin, authed.user.id, {
    action: "shipping.resend",
    details: { requested: ids.length, ok, note: note || null },
  });
  return NextResponse.json({ ok, failed });
}
