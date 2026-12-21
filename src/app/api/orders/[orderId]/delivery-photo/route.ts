// POST /api/orders/[orderId]/delivery-photo  (multipart: photo)
// The student confirms they received their book by uploading a photo of it.
// Only the order's owner, only while the parcel is "จัดส่ง". The photo goes to
// the PRIVATE delivery-photos bucket (service role) and the order becomes
// "สำเร็จ". The browser re-encodes the photo first (strips EXIF/GPS); the
// server checks the file really is a JPEG/PNG/WebP image.
import { NextResponse } from "next/server";
import { authenticateRequest, adminClient } from "@/lib/auth-server";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BYTES = 5 * 1024 * 1024;

function imageKind(buf: Buffer): { ext: string; type: string } | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { ext: "png", type: "image/png" };
  }
  if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    return { ext: "webp", type: "image/webp" };
  }
  return null;
}

export async function POST(req: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const authed = await authenticateRequest(req);
  if (!authed) return NextResponse.json({ error: "unauthorized", message: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  const { orderId } = await params;
  if (!UUID_RE.test(orderId)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const limit = await checkRateLimit(`delivery-photo:${authed.user.id}`, 6, 10 * 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "rate_limited", message: "ลองใหม่อีกครั้งในไม่กี่นาที" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
    );
  }

  let file: File | null = null;
  try {
    const form = await req.formData();
    const f = form.get("photo");
    file = f instanceof File ? f : null;
  } catch {
    return NextResponse.json({ error: "invalid_body", message: "อ่านไฟล์ไม่สำเร็จ" }, { status: 400 });
  }
  if (!file || file.size === 0) return NextResponse.json({ error: "missing_photo", message: "กรุณาเลือกรูป" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "too_large", message: "รูปต้องไม่เกิน 5 MB" }, { status: 400 });

  const buf = Buffer.from(await file.arrayBuffer());
  const kind = imageKind(buf);
  if (!kind) return NextResponse.json({ error: "invalid_type", message: "รองรับเฉพาะรูป JPG, PNG หรือ WebP" }, { status: 400 });

  // Ownership + state check before storing anything (the RPC re-checks both).
  const admin = adminClient();
  const { data: order } = await admin
    .from("orders")
    .select("user_id, status, shipping_status")
    .eq("id", orderId)
    .maybeSingle();
  if (!order || order.user_id !== authed.user.id || order.status !== "paid") {
    return NextResponse.json({ error: "not_found", message: "ไม่พบคำสั่งซื้อ" }, { status: 404 });
  }
  if (order.shipping_status !== "shipping") {
    return NextResponse.json({ error: "not_shipping", message: "ยืนยันรับของได้หลังจากพัสดุถูกจัดส่งแล้ว" }, { status: 409 });
  }

  const path = `${authed.user.id}/${orderId}-${Date.now()}.${kind.ext}`;
  const bucket = admin.storage.from("delivery-photos");
  const { error: upErr } = await bucket.upload(path, buf, { contentType: kind.type, upsert: false });
  if (upErr) {
    console.error("[delivery-photo] upload failed", upErr.message);
    return NextResponse.json({ error: "upload_failed", message: "อัปโหลดไม่สำเร็จ กรุณาลองใหม่" }, { status: 502 });
  }

  const { error: rpcErr } = await admin.rpc("student_confirm_delivery", {
    p_order_id: orderId,
    p_user_id: authed.user.id,
    p_photo_path: path,
  });
  if (rpcErr) {
    await bucket.remove([path]);
    const notShipping = rpcErr.message?.includes("not_shipping");
    return NextResponse.json(
      { error: notShipping ? "not_shipping" : "db_error", message: notShipping ? "สถานะพัสดุเปลี่ยนไปแล้ว" : "บันทึกไม่สำเร็จ" },
      { status: notShipping ? 409 : 500 }
    );
  }
  return NextResponse.json({ ok: true, status: "delivered" });
}
