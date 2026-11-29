// GET /api/admin/shipping/[orderId]/photo
// A 2-minute signed URL for the student's delivery-confirmation photo (private
// bucket). Each view is written to admin_audit_log. Admin only.
import { NextResponse } from "next/server";
import { requireAdmin, UUID_RE } from "@/lib/admin-route";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin } = authed;
  const { orderId } = await params;
  if (!UUID_RE.test(orderId)) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const { data: order } = await admin.from("orders").select("delivery_photo_path").eq("id", orderId).maybeSingle();
  const path = order?.delivery_photo_path as string | null | undefined;
  if (!path) return NextResponse.json({ error: "no_photo", message: "ยังไม่มีรูปยืนยัน" }, { status: 404 });

  const { data, error } = await admin.storage.from("delivery-photos").createSignedUrl(path, 120);
  if (error || !data?.signedUrl) {
    console.error("[admin/shipping/photo] sign failed", error?.message);
    return NextResponse.json({ error: "sign_failed" }, { status: 502 });
  }
  await logAdminAction(admin, authed.user.id, { action: "delivery_photo.view", targetType: "order", targetId: orderId });
  return NextResponse.json({ url: data.signedUrl }, { headers: { "Cache-Control": "no-store" } });
}
