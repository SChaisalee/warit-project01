// Admin: every student's attempts on one set — best, latest, how many tries.
import { NextResponse } from "next/server";
import { requireAdmin, UUID_RE } from "@/lib/admin-route";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ setId: string }> }) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin, user } = authed;
  const { setId } = await params;
  if (!UUID_RE.test(setId)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { data: set } = await admin
    .from("exercise_sets")
    .select("id, course_id, title")
    .eq("id", setId)
    .maybeSingle();
  if (!set) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { data: attempts, error } = await admin
    .from("exercise_attempts")
    .select("user_id, score, total, passed, created_at")
    .eq("set_id", setId)
    .order("created_at", { ascending: true });
  if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });

  type Agg = {
    user_id: string;
    attempts: number;
    best: { score: number; total: number };
    latest: { score: number; total: number; at: string };
    first_at: string;
    passed: boolean;
  };
  const byUser = new Map<string, Agg>();
  for (const a of attempts ?? []) {
    const uid = a.user_id as string;
    const s = { score: a.score as number, total: a.total as number };
    const at = a.created_at as string;
    const cur = byUser.get(uid);
    if (!cur) {
      byUser.set(uid, { user_id: uid, attempts: 1, best: s, latest: { ...s, at }, first_at: at, passed: !!a.passed });
      continue;
    }
    cur.attempts += 1;
    if (a.passed) cur.passed = true;
    if (s.score / Math.max(s.total, 1) > cur.best.score / Math.max(cur.best.total, 1)) cur.best = s;
    cur.latest = { ...s, at };
  }

  const ids = [...byUser.keys()];
  const names = new Map<string, { name: string; email: string | null }>();
  if (ids.length > 0) {
    const { data: profiles } = await admin
      .from("profiles")
      .select("id, full_name, email")
      .in("id", ids);
    for (const p of profiles ?? []) {
      names.set(p.id as string, {
        name: (p.full_name as string | null) || "",
        email: (p.email as string | null) ?? null,
      });
    }
  }

  await logAdminAction(admin, user.id, {
    action: "exercise.scores_view",
    targetType: "exercise_set",
    targetId: setId,
    details: { students: ids.length },
  });

  return NextResponse.json({
    set: { id: set.id, title: set.title, course_id: set.course_id },
    students: [...byUser.values()]
      .map((a) => ({ ...a, name: names.get(a.user_id)?.name ?? "", email: names.get(a.user_id)?.email ?? null }))
      .sort((a, b) => b.latest.at.localeCompare(a.latest.at)),
  });
}
