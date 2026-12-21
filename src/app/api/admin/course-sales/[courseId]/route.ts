// Admin: read or flip a static course's "sales open" switch (public.course_sales).
// PUT { isOpen: boolean, note?: string } — note is what the sales page shows
// while closed (e.g. "เปิดขาย 15 ม.ค. 2570").
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-route";
import { logAdminAction } from "@/lib/admin-audit";
import { courses as staticCatalog } from "@/lib/data";

export const runtime = "nodejs";

const NOTE_MAX = 120;

async function courseIdOf(params: Promise<{ courseId: string }>): Promise<number | null> {
  const n = Number((await params).courseId);
  // Only static-catalog courses use this switch; DB courses have is_published.
  return staticCatalog.some((c) => c.id === n) ? n : null;
}

export async function GET(req: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const courseId = await courseIdOf(params);
  if (courseId === null) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { data, error } = await authed.admin
    .from("course_sales")
    .select("is_open, closed_note, updated_at")
    .eq("course_id", courseId)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });
  return NextResponse.json({
    isOpen: data ? data.is_open : true,
    note: data?.closed_note ?? "",
    updatedAt: data?.updated_at ?? null,
  });
}

export async function PUT(req: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const courseId = await courseIdOf(params);
  if (courseId === null) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const body = (await req.json().catch(() => null)) as { isOpen?: unknown; note?: unknown } | null;
  if (typeof body?.isOpen !== "boolean") return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const note = typeof body.note === "string" ? body.note.trim().slice(0, NOTE_MAX) : undefined;

  const { admin, user } = authed;
  const row: Record<string, unknown> = {
    course_id: courseId,
    is_open: body.isOpen,
    updated_at: new Date().toISOString(),
    updated_by: user.id,
  };
  if (note !== undefined) row.closed_note = note;
  const { error } = await admin.from("course_sales").upsert(row);
  if (error) {
    console.error("[admin/course-sales PUT] failed", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }

  // The sales page is cached for 5 minutes; show the change now.
  revalidatePath(`/courses/${courseId}`);
  revalidatePath("/courses");
  revalidatePath("/");

  await logAdminAction(admin, user.id, {
    action: body.isOpen ? "course_sales.open" : "course_sales.close",
    targetType: "course",
    targetId: courseId,
    details: note !== undefined ? { note } : undefined,
  });
  return NextResponse.json({ ok: true });
}
