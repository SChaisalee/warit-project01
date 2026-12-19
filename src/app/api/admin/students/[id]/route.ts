// GET /api/admin/students/[id] — everything the admin needs about one student:
// profile, courses with lesson progress, coins with history, and orders with
// book lines and the shipping address snapshot taken at order time.
// "Completed" lessons follow the same rule as คอร์สของฉัน: a lesson_progress
// row with completed = true (the student marked it as finished); merely
// opening a lesson doesn't count. Admin only.
import { NextResponse } from "next/server";
import { courseTitles, requireAdmin, UUID_RE } from "@/lib/admin-route";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin } = authed;
  const { id } = await params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const { data: profile, error: profileErr } = await admin
    .from("profiles")
    .select("id, full_name, email, created_at, is_admin")
    .eq("id", id)
    .maybeSingle();
  if (profileErr) {
    console.error("[admin/students/id] profile", profileErr);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  if (!profile) return NextResponse.json({ error: "not_found" }, { status: 404 });

  // Opening a student's file shows their address and purchase history.
  await logAdminAction(admin, authed.user.id, { action: "student.view", targetType: "user", targetId: id });

  const [entitlements, progress, coins, coinTx, orders] = await Promise.all([
    admin.from("user_courses").select("course_id, acquired_at, order_id").eq("user_id", id),
    admin.from("lesson_progress").select("course_id, completed, updated_at").eq("user_id", id),
    admin.from("user_coins").select("balance").eq("user_id", id).maybeSingle(),
    admin
      .from("coin_transactions")
      .select("id, amount, kind, source, reason, reference_id, created_at")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(200),
    admin
      .from("orders")
      .select(
        "id, status, total_amount, created_at, paid_at, shipping_address, shipping_status, shipping_updated_at, order_items(course_id, course_title, price, book_title, book_price, book_qty, book_only)"
      )
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);
  const failed = [entitlements, progress, coins, coinTx, orders].find((r) => r.error);
  if (failed?.error) {
    console.error("[admin/students/id] query failed", failed.error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }

  const owned = (entitlements.data ?? []) as { course_id: number; acquired_at: string; order_id: string | null }[];
  const courseIds = owned.map((o) => o.course_id);

  // Lessons per course (only courses with uploaded lessons have rows).
  const lessonCounts = new Map<number, number>();
  if (courseIds.length > 0) {
    const { data: lessons } = await admin.from("lessons").select("course_id").in("course_id", courseIds);
    for (const l of lessons ?? []) {
      const c = l.course_id as number;
      lessonCounts.set(c, (lessonCounts.get(c) ?? 0) + 1);
    }
  }
  const done = new Map<number, number>();
  const lastStudied = new Map<number, string>();
  for (const p of (progress.data ?? []) as { course_id: number; completed: boolean; updated_at: string }[]) {
    if (p.completed) done.set(p.course_id, (done.get(p.course_id) ?? 0) + 1);
    const prev = lastStudied.get(p.course_id);
    if (!prev || p.updated_at > prev) lastStudied.set(p.course_id, p.updated_at);
  }
  const titles = await courseTitles(admin, courseIds);

  const courses = owned
    .map((o) => {
      const total = lessonCounts.get(o.course_id) ?? 0;
      const completed = Math.min(done.get(o.course_id) ?? 0, total || Infinity);
      return {
        course_id: o.course_id,
        title: titles.get(o.course_id) ?? `คอร์ส #${o.course_id}`,
        acquired_at: o.acquired_at,
        access: "active" as const,
        total_lessons: total,
        completed_lessons: completed,
        percent: total > 0 ? Math.round((completed / total) * 100) : null,
        last_studied_at: lastStudied.get(o.course_id) ?? null,
      };
    })
    .sort((a, b) => b.acquired_at.localeCompare(a.acquired_at));

  return NextResponse.json({
    profile: {
      id: profile.id,
      full_name: profile.full_name,
      email: profile.email,
      created_at: profile.created_at,
      is_admin: profile.is_admin,
    },
    courses,
    completed_lessons_total: courses.reduce((s, c) => s + c.completed_lessons, 0),
    coins: {
      balance: (coins.data?.balance as number | undefined) ?? 0,
      transactions: coinTx.data ?? [],
    },
    orders: orders.data ?? [],
  });
}
