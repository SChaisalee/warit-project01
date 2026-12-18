// Student: submit an answer sheet. The server grades it, stores the attempt
// and only then hands back the answer key and explanations.
import { NextResponse } from "next/server";
import { authenticateRequest, adminClient } from "@/lib/auth-server";
import { UUID_RE } from "@/lib/admin-route";
import { rateLimit } from "@/lib/rate-limit";
import { courseAccess, toSetRow } from "@/lib/exercises-server";
import { grade, missingAnswers, validAnswers } from "@/lib/exercises";

export const runtime = "nodejs";

export async function POST(req: Request, { params }: { params: Promise<{ setId: string }> }) {
  const authed = await authenticateRequest(req);
  if (!authed) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { setId } = await params;
  if (!UUID_RE.test(setId)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const limit = rateLimit(`exercise-submit:${authed.user.id}`, 20, 60_000);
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
    .select("id, course_id, is_published, questions")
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

  const answers = body!.answers as number[];
  const g = grade(set.questions, answers);
  const { data: saved, error } = await admin
    .from("exercise_attempts")
    .insert({
      user_id: authed.user.id,
      set_id: set.id,
      course_id: set.course_id,
      answers,
      score: g.score,
      total: g.total,
    })
    .select("created_at")
    .single();
  if (error || !saved) {
    console.error("[exercises/submit] insert failed", error?.message);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }

  return NextResponse.json({ result: { ...g, submitted_at: saved.created_at } });
}
