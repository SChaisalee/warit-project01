// Student: submit an answer sheet. The server grades it and stores the
// attempt. Below the set's pass mark the student gets only their total and
// may try again; at or above it they get the key, explanations and the
// set's coins (once), and the set is done — no more attempts.
import { NextResponse } from "next/server";
import { authenticateRequest, adminClient } from "@/lib/auth-server";
import { UUID_RE } from "@/lib/admin-route";
import { checkRateLimit } from "@/lib/rate-limit";
import { awardPassCoins, courseAccess, hasPassed, toSetRow } from "@/lib/exercises-server";
import { grade, isPass, missingAnswers, passReward, validAnswers } from "@/lib/exercises";

export const runtime = "nodejs";

export async function POST(req: Request, { params }: { params: Promise<{ setId: string }> }) {
  const authed = await authenticateRequest(req);
  if (!authed) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { setId } = await params;
  if (!UUID_RE.test(setId)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const limit = await checkRateLimit(`exercise-submit:${authed.user.id}`, 20, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
    );
  }

  const body = (await req.json().catch(() => null)) as { answers?: unknown } | null;

  const admin = adminClient();
  const { data: raw } = await admin
    .from("exercise_sets")
    .select("id, course_id, title, is_published, questions, pass_percent, pass_coins, perfect_coins")
    .eq("id", setId)
    .maybeSingle();
  if (!raw) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const set = toSetRow(raw);

  const access = await courseAccess(admin, authed.user.id, set.course_id);
  if (!access.ok) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!set.is_published && !access.isAdmin) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  // An admin trying out a draft can hit a key that isn't finished yet.
  if (set.questions.length === 0 || missingAnswers(set.questions).length > 0) {
    return NextResponse.json({ error: "set_incomplete" }, { status: 409 });
  }
  if (!validAnswers(set.questions, body?.answers)) {
    return NextResponse.json({ error: "answer_all" }, { status: 400 });
  }

  // Passed already: the set is done (admins may keep trying it out).
  if (!access.isAdmin && (await hasPassed(admin, authed.user.id, set.id))) {
    return NextResponse.json({ error: "already_passed" }, { status: 409 });
  }

  const answers = body!.answers as number[];
  const g = grade(set.questions, answers);
  const reward = { passed: isPass(g.score, g.total, set.pass_percent), ...passReward(g.score, g.total, set) };
  const { data: saved, error } = await admin
    .from("exercise_attempts")
    .insert({
      user_id: authed.user.id,
      set_id: set.id,
      course_id: set.course_id,
      answers,
      score: g.score,
      total: g.total,
      passed: reward.passed,
    })
    .select("created_at")
    .single();
  if (error || !saved) {
    console.error("[exercises/submit] insert failed", error?.message);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }

  const pass = { pass_percent: set.pass_percent, passed: reward.passed };
  if (!reward.passed) {
    // Score only: no key, no per-question marks.
    return NextResponse.json({ attempt: { score: g.score, total: g.total, submitted_at: saved.created_at }, ...pass });
  }
  const coins = access.isAdmin
    ? 0
    : await awardPassCoins(admin, authed.user.id, set, reward.coins, reward.perfect);
  return NextResponse.json({
    result: { ...g, submitted_at: saved.created_at },
    ...pass,
    coins_awarded: coins,
    can_retake: access.isAdmin,
  });
}
