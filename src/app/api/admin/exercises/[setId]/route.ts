// Admin: read, save or delete one exercise set (answer key included).
import { NextResponse } from "next/server";
import { requireAdmin, UUID_RE } from "@/lib/admin-route";
import { logAdminAction } from "@/lib/admin-audit";
import { deleteObject } from "@/lib/r2-server";
import { SET_COLUMNS, toSetRow } from "@/lib/exercises-server";
import { clampInt, MAX_REWARD_COINS, missingAnswers, normalizeQuestions } from "@/lib/exercises";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ setId: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { setId } = await params;
  if (!UUID_RE.test(setId)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { data, error } = await authed.admin
    .from("exercise_sets")
    .select(SET_COLUMNS)
    .eq("id", setId)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });
  if (!data) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ set: toSetRow(data) });
}

type PutBody = {
  title?: string;
  book_ref?: string | null;
  sort_index?: number;
  is_published?: boolean;
  questions?: unknown;
  pass_percent?: number;
  pass_coins?: number;
  perfect_coins?: number;
};

export async function PUT(req: Request, { params }: Ctx) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin, user } = authed;
  const { setId } = await params;
  if (!UUID_RE.test(setId)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const body = (await req.json().catch(() => null)) as PutBody | null;
  if (!body) return NextResponse.json({ error: "invalid_body" }, { status: 400 });

  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.title !== undefined) {
    const title = String(body.title).trim().slice(0, 200);
    if (!title) return NextResponse.json({ error: "missing_title" }, { status: 400 });
    update.title = title;
  }
  if (body.book_ref !== undefined) {
    const ref = body.book_ref === null ? "" : String(body.book_ref).trim().slice(0, 200);
    update.book_ref = ref || null;
  }
  if (body.sort_index !== undefined) {
    const n = Math.round(Number(body.sort_index));
    if (!Number.isFinite(n)) return NextResponse.json({ error: "invalid_sort" }, { status: 400 });
    update.sort_index = n;
  }

  for (const [key, min, max] of [
    ["pass_percent", 1, 100],
    ["pass_coins", 0, MAX_REWARD_COINS],
    ["perfect_coins", 0, MAX_REWARD_COINS],
  ] as const) {
    if (body[key] === undefined) continue;
    const n = clampInt(body[key], min, max);
    if (n === null) return NextResponse.json({ error: `invalid_${key}` }, { status: 400 });
    update[key] = n;
  }

  // The published check runs on the questions as they will be after this save.
  let questions = undefined as ReturnType<typeof normalizeQuestions> | undefined;
  if (body.questions !== undefined) {
    questions = normalizeQuestions(body.questions);
    update.questions = questions;
  }
  if (body.is_published !== undefined) update.is_published = !!body.is_published;

  const willPublish =
    body.is_published === true ||
    (body.is_published === undefined && questions !== undefined);
  if (willPublish) {
    let finalQuestions = questions;
    let published = body.is_published === true;
    if (!finalQuestions || body.is_published === undefined) {
      const { data: cur } = await admin
        .from("exercise_sets")
        .select("questions, is_published")
        .eq("id", setId)
        .maybeSingle();
      if (!cur) return NextResponse.json({ error: "not_found" }, { status: 404 });
      finalQuestions = finalQuestions ?? normalizeQuestions(cur.questions);
      published = published || !!cur.is_published;
    }
    // A published set must be complete: students can't be graded otherwise.
    if (published) {
      if (finalQuestions.length === 0) {
        return NextResponse.json({ error: "no_questions" }, { status: 400 });
      }
      const missing = missingAnswers(finalQuestions);
      if (missing.length > 0) {
        return NextResponse.json({ error: "missing_answers", missing }, { status: 400 });
      }
    }
  }

  const { data, error } = await admin
    .from("exercise_sets")
    .update(update)
    .eq("id", setId)
    .select(SET_COLUMNS)
    .maybeSingle();
  if (error) {
    console.error("[admin/exercises] update failed", error.message);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "not_found" }, { status: 404 });

  await logAdminAction(admin, user.id, {
    action: "exercise.update",
    targetType: "exercise_set",
    targetId: setId,
    details: { fields: Object.keys(update).filter((k) => k !== "updated_at") },
  });
  return NextResponse.json({ set: toSetRow(data) });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin, user } = authed;
  const { setId } = await params;
  if (!UUID_RE.test(setId)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { data: row } = await admin
    .from("exercise_sets")
    .select("id, course_id, video_storage_key")
    .eq("id", setId)
    .maybeSingle();
  if (!row) return NextResponse.json({ error: "not_found" }, { status: 404 });

  // Attempts go with the set (on delete cascade).
  const { error } = await admin.from("exercise_sets").delete().eq("id", setId);
  if (error) {
    console.error("[admin/exercises] delete failed", error.message);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  if (row.video_storage_key) {
    try {
      await deleteObject(row.video_storage_key as string);
    } catch (e) {
      console.error("[admin/exercises] R2 delete failed", e);
    }
  }

  await logAdminAction(admin, user.id, {
    action: "exercise.delete",
    targetType: "exercise_set",
    targetId: setId,
    details: { courseId: row.course_id },
  });
  return NextResponse.json({ ok: true });
}
