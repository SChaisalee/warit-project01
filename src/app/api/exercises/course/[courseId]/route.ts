// Student: the course's published exercise sets, with the caller's own scores.
// No answers here — only titles, book page and question counts.
import { NextResponse } from "next/server";
import { authenticateRequest, adminClient } from "@/lib/auth-server";
import { courseAccess } from "@/lib/exercises-server";
import { normalizeQuestions } from "@/lib/exercises";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const authed = await authenticateRequest(req);
  if (!authed) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { courseId: raw } = await params;
  const courseId = Number(raw);
  if (!Number.isInteger(courseId)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const admin = adminClient();
  const access = await courseAccess(admin, authed.user.id, courseId);
  if (!access.ok) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { data: sets, error } = await admin
    .from("exercise_sets")
    .select("id, title, book_ref, questions, pass_percent, pass_coins, perfect_coins, video_storage_key")
    .eq("course_id", courseId)
    .eq("is_published", true)
    .order("sort_index", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });

  const ids = (sets ?? []).map((s) => s.id as string);
  const mine = new Map<string, { attempts: number; best: number; bestTotal: number; passed: boolean }>();
  if (ids.length > 0) {
    const { data: attempts } = await admin
      .from("exercise_attempts")
      .select("set_id, score, total, passed")
      .eq("user_id", authed.user.id)
      .in("set_id", ids);
    for (const a of attempts ?? []) {
      const id = a.set_id as string;
      const cur = mine.get(id) ?? { attempts: 0, best: -1, bestTotal: 0, passed: false };
      cur.attempts += 1;
      if (a.passed) cur.passed = true;
      if ((a.score as number) > cur.best) {
        cur.best = a.score as number;
        cur.bestTotal = a.total as number;
      }
      mine.set(id, cur);
    }
  }

  return NextResponse.json({
    sets: (sets ?? []).map((s) => {
      const m = mine.get(s.id as string);
      return {
        id: s.id,
        title: s.title,
        book_ref: s.book_ref,
        question_count: normalizeQuestions(s.questions).length,
        has_video: !!s.video_storage_key,
        attempts: m?.attempts ?? 0,
        best: m ? { score: m.best, total: m.bestTotal } : null,
        passed: m?.passed ?? false,
        pass_percent: s.pass_percent as number,
        reward_coins: Math.max(s.pass_coins as number, s.perfect_coins as number),
      };
    }),
  });
}
