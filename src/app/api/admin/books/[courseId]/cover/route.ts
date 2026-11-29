// POST /api/admin/books/[courseId]/cover  (multipart: file)
// Upload a book cover image to the public course-thumbnails bucket with the
// service role and return its public URL. The admin then saves that URL with
// the book. JPEG/PNG/WebP up to 5 MB (the bucket enforces the same). Admin only.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-route";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(req: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const courseId = Number((await params).courseId);
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  let file: File | null = null;
  try {
    const form = await req.formData();
    const f = form.get("file");
    file = f instanceof File ? f : null;
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  if (!file) return NextResponse.json({ error: "missing_file", message: "กรุณาเลือกไฟล์รูป" }, { status: 400 });
  const ext = TYPES[file.type];
  if (!ext) return NextResponse.json({ error: "invalid_type", message: "รองรับเฉพาะ JPG, PNG หรือ WebP" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "too_large", message: "ไฟล์ต้องไม่เกิน 5 MB" }, { status: 400 });

  const path = `books/${courseId}-${Date.now()}.${ext}`;
  const storage = authed.admin.storage.from("course-thumbnails");
  const { error } = await storage.upload(path, Buffer.from(await file.arrayBuffer()), {
    contentType: file.type,
    upsert: false,
  });
  if (error) {
    console.error("[admin/books/cover] upload failed", error);
    return NextResponse.json({ error: "upload_failed", message: "อัปโหลดไม่สำเร็จ กรุณาลองใหม่" }, { status: 502 });
  }
  await logAdminAction(authed.admin, authed.user.id, {
    action: "book.cover",
    targetType: "course_book",
    targetId: courseId,
    details: { path, bytes: file.size },
  });
  return NextResponse.json({ url: storage.getPublicUrl(path).data.publicUrl });
}
