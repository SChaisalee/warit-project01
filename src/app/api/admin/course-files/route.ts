// GET /api/admin/course-files?courseId=10 — the course's study PDFs in the
// order students see them. Uploads go through /api/admin/upload (kind "file").
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-route";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;

  const courseId = Number(new URL(req.url).searchParams.get("courseId"));
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return NextResponse.json({ error: "missing_course" }, { status: 400 });
  }
  const { data, error } = await authed.admin
    .from("course_files")
    .select("id, title, file_name, size_bytes")
    .eq("course_id", courseId)
    .order("sort_index")
    .order("created_at");
  if (error) {
    console.error("[admin/course-files] list failed", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  return NextResponse.json({ files: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}
