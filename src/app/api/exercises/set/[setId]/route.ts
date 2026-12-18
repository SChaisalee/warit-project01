// Student: one exercise set. Before the first submit this returns only the
// shape of the sheet (how many choices each question has). Once the caller has
// submitted, it also returns their latest attempt graded against the key, with
// explanations — they have already seen those.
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
    .select("id, course_id, title, book_ref, is_published, questions, video_storage_key")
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
    .select("answers, score, total, created_at")
    .eq("set_id", setId)
    .eq("user_id", authed.user.id)
    .order("created_at", { ascending: false });

  const list = attempts ?? [];
  const latest = list[0];
  let result = null;
  if (latest && validAnswers(set.questions, latest.answers)) {
    // Graded against the current key, so a fixed typo in the key shows fixed.
    const g = grade(set.questions, latest.answers);
    result = { ...g, submitted_at: latest.created_at };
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
    },
    attempts: list.length,
    best,
    result,
  });
}
