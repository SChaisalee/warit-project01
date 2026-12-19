// Student: one exercise set. Until the caller passes it this returns only the
// shape of the sheet (how many choices each question has), the pass mark and
// their last total. Once they have passed, it also returns their passing
// attempt graded against the key, with explanations, and the coins it earned.
import { NextResponse } from "next/server";
import { authenticateRequest, adminClient } from "@/lib/auth-server";
import { UUID_RE } from "@/lib/admin-route";
import { courseAccess, toSetRow } from "@/lib/exercises-server";
import { grade, validAnswers } from "@/lib/exercises";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ setId: string }> }) {
  const authed = await authenticateRequest(req);
  if (!authed) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { setId } = await params;
  if (!UUID_RE.test(setId)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const admin = adminClient();
  const { data: raw } = await admin
    .from("exercise_sets")
    .select("id, course_id, title, book_ref, is_published, questions, pass_percent, pass_coins, perfect_coins, video_storage_key")
    .eq("id", setId)
    .maybeSingle();
  if (!raw) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const set = toSetRow(raw);

  const access = await courseAccess(admin, authed.user.id, set.course_id);
  if (!access.ok) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  // Drafts are visible to admins only (so they can try the sheet out).
  if (!set.is_published && !access.isAdmin) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const { data: attempts } = await admin
    .from("exercise_attempts")
    .select("answers, score, total, passed, created_at")
    .eq("set_id", setId)
    .eq("user_id", authed.user.id)
    .order("created_at", { ascending: false });

  const list = attempts ?? [];
  const passedAttempt = list.find((a) => a.passed);
  const latest = list[0];
  let result = null;
  if (passedAttempt && validAnswers(set.questions, passedAttempt.answers)) {
    // Graded against the current key, so a fixed typo in the key shows fixed.
    const g = grade(set.questions, passedAttempt.answers);
    result = { ...g, submitted_at: passedAttempt.created_at };
  }
  let coinsEarned = 0;
  if (passedAttempt) {
    const { data: tx } = await admin
      .from("coin_transactions")
      .select("amount")
      .eq("idempotency_key", `exercise-pass:${set.id}:${authed.user.id}`)
      .maybeSingle();
    coinsEarned = (tx?.amount as number | undefined) ?? 0;
  }
  const best = list.reduce<{ score: number; total: number } | null>(
    (b, a) => (!b || (a.score as number) > b.score ? { score: a.score as number, total: a.total as number } : b),
    null
  );

  return NextResponse.json({
    set: {
      id: set.id,
      course_id: set.course_id,
      title: set.title,
      book_ref: set.book_ref,
      is_published: set.is_published,
      questions: set.questions.map((q) => ({ choices: q.choices })),
      has_video: !!set.video_storage_key,
      pass_percent: set.pass_percent,
      pass_coins: set.pass_coins,
      perfect_coins: Math.max(set.perfect_coins, set.pass_coins),
    },
    attempts: list.length,
    best,
    passed: !!passedAttempt,
    // Passing ends the set; admins may keep trying it out.
    can_retake: !passedAttempt || access.isAdmin,
    // Not passed yet: their last total only (no per-question marks).
    last_attempt:
      !passedAttempt && latest
        ? { score: latest.score as number, total: latest.total as number, submitted_at: latest.created_at as string }
        : null,
    result,
    coins_earned: coinsEarned,
  });
}
