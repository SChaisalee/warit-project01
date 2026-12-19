// Student: GET /api/course-files?courseId=10 → the course's study PDFs, for
// students who own the course (admins too). Others get 403.
import { NextResponse } from "next/server";
import { authenticateRequest, adminClient } from "@/lib/auth-server";
import { courseAccess } from "@/lib/exercises-server";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const authed = await authenticateRequest(req);
  if (!authed) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const courseId = Number(new URL(req.url).searchParams.get("courseId"));
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return NextResponse.json({ error: "missing_course" }, { status: 400 });
  }
  const admin = adminClient();
  const access = await courseAccess(admin, authed.user.id, courseId);
  if (!access.ok) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { data, error } = await admin
    .from("course_files")
    .select("id, title, file_name, size_bytes")
    .eq("course_id", courseId)
    .order("sort_index")
    .order("created_at");
  if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });
  return NextResponse.json({ files: data ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
}
