// GET /api/admin/students/export?search=&sort=&dir=&ids=uuid,uuid
// CSV of the student list (Excel-ready, UTF-8 BOM, formula-safe). With `ids`
// only those students are exported, otherwise every student matching the
// current search. Admin only.
import { NextResponse } from "next/server";
import { csvResponse, requireAdmin, UUID_RE } from "@/lib/admin-route";
import { listStudents, parseStudentQuery, type StudentRow } from "@/lib/admin-students";
import { toCsv } from "@/lib/csv";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

const BATCH = 500;
const MAX_ROWS = 20_000;

export async function GET(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;

  const params = new URL(req.url).searchParams;
  const q = parseStudentQuery(params);
  const ids = new Set(
    (params.get("ids") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => UUID_RE.test(s))
  );

  const rows: StudentRow[] = [];
  try {
    for (let offset = 0; offset < MAX_ROWS; offset += BATCH) {
      const page = await listStudents(authed.admin, q, BATCH, offset);
      rows.push(...(ids.size > 0 ? page.rows.filter((r) => ids.has(r.user_id)) : page.rows));
      if (page.rows.length < BATCH) break;
    }
  } catch (e) {
    console.error("[admin/students/export] failed", e);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }

  const logged = await logAdminAction(authed.admin, authed.user.id, {
    action: "export.students",
    details: { rows: rows.length, selected: ids.size, search: q.search || null, sort: q.sort },
  });
  if (!logged) return NextResponse.json({ error: "audit_failed" }, { status: 500 });

  const csv = toCsv(
    ["ชื่อ", "อีเมล", "วันที่สมัคร", "จำนวนคอร์ส", "บทเรียนที่เรียนจบ", "เหรียญ"],
    rows.map((r) => [
      r.full_name ?? "",
      r.email ?? "",
      new Date(r.created_at).toLocaleDateString("th-TH", { timeZone: "Asia/Bangkok" }),
      r.courses_count,
      r.completed_lessons,
      r.coins,
    ])
  );
  return csvResponse("students", csv);
}
