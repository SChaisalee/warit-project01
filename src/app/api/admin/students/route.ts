// GET /api/admin/students?search=&sort=&dir=&page=&pageSize=
// One page of students (non-admin accounts) with purchased-course count,
// completed-lesson count and coin balance. Admin only.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-route";
import { listStudents, parseStudentQuery } from "@/lib/admin-students";

export const runtime = "nodejs";

const PAGE_SIZES = [10, 20, 50, 100];

export async function GET(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;

  const params = new URL(req.url).searchParams;
  const q = parseStudentQuery(params);
  const pageSize = PAGE_SIZES.includes(Number(params.get("pageSize"))) ? Number(params.get("pageSize")) : 20;
  const page = Math.max(1, Math.floor(Number(params.get("page")) || 1));

  try {
    const { rows, total } = await listStudents(authed.admin, q, pageSize, (page - 1) * pageSize);
    return NextResponse.json({ rows, total, page, pageSize });
  } catch (e) {
    console.error("[admin/students] list failed", e);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}
