// PUT /api/admin/books/[courseId]  { title, description, cover_url, price, is_available }
// Create or update the book offered with a course. Prices are whole baht and
// include delivery. Turning is_available off hides the book from students
// without touching past orders (they keep their own price/title snapshot).
// Admin only.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-route";
import { ADMIN_BOOK_COLUMNS } from "@/lib/books";
import { logAdminAction } from "@/lib/admin-audit";
import { courses as staticCourses } from "@/lib/data";

export const runtime = "nodejs";

export async function PUT(req: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin } = authed;
  const courseId = Number((await params).courseId);
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  // The course must exist (static catalog or public.courses).
  if (!staticCourses.some((c) => c.id === courseId)) {
    const { data: row } = await admin.from("courses").select("id").eq("id", courseId).maybeSingle();
    if (!row) return NextResponse.json({ error: "course_not_found", message: "ไม่พบคอร์สนี้" }, { status: 404 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const coverRaw = typeof body.cover_url === "string" ? body.cover_url.trim() : "";
  const price = Number(body.price);
  const isAvailable = body.is_available === true;
  const weight = body.weight_kg === undefined || body.weight_kg === "" ? 0.5 : Number(body.weight_kg);
  const size = (v: unknown) => (v === undefined || v === null || v === "" ? null : Number(v));
  const dims = { width_cm: size(body.width_cm), length_cm: size(body.length_cm), height_cm: size(body.height_cm) };

  const errors: Record<string, string> = {};
  if (!Number.isFinite(weight) || weight <= 0 || weight > 50) errors.weight_kg = "น้ำหนักต้องมากกว่า 0 และไม่เกิน 50 กก.";
  for (const [k, v] of Object.entries(dims)) {
    if (v !== null && (!Number.isInteger(v) || v < 1 || v > 100)) errors[k] = "ขนาดต้องเป็นจำนวนเต็ม 1–100 ซม.";
  }
  const sizeSum = Object.values(dims).reduce<number>((sum, v) => sum + (v ?? 0), 0);
  if (sizeSum > 280) errors.height_cm ??= "กว้าง + ยาว + สูง ต้องไม่เกิน 280 ซม. (ข้อกำหนดของ Flash)";
  if (!title || title.length > 200) errors.title = "กรุณากรอกชื่อหนังสือ (ไม่เกิน 200 ตัวอักษร)";
  if (description.length > 1000) errors.description = "คำอธิบายยาวเกิน 1,000 ตัวอักษร";
  if (!Number.isInteger(price) || price < 0 || price > 100000) errors.price = "ราคาต้องเป็นจำนวนเต็ม 0–100,000 บาท";
  if (coverRaw) {
    try {
      const u = new URL(coverRaw);
      if (u.protocol !== "https:" || coverRaw.length > 1000) throw new Error("bad");
    } catch {
      errors.cover_url = "ลิงก์รูปปกต้องขึ้นต้นด้วย https://";
    }
  }
  if (Object.keys(errors).length > 0) {
    return NextResponse.json({ error: "invalid_fields", message: "ข้อมูลไม่ถูกต้อง", fields: errors }, { status: 400 });
  }

  const { data, error } = await admin
    .from("course_books")
    .upsert({
      course_id: courseId,
      title,
      description,
      cover_url: coverRaw || null,
      price,
      is_available: isAvailable,
      weight_kg: Math.round(weight * 100) / 100,
      ...dims,
    })
    .select(ADMIN_BOOK_COLUMNS)
    .single();
  if (error) {
    console.error("[admin/books] upsert failed", error);
    return NextResponse.json({ error: "db_error", message: "บันทึกไม่สำเร็จ กรุณาลองใหม่" }, { status: 500 });
  }
  await logAdminAction(admin, authed.user.id, {
    action: "book.update",
    targetType: "course_book",
    targetId: courseId,
    details: { title, price, is_available: isAvailable },
  });
  return NextResponse.json({ book: data });
}
