// Admin: list a course's exercise sets, or create a new (draft) set.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-route";
import { logAdminAction } from "@/lib/admin-audit";
import { toSetRow } from "@/lib/exercises-server";
import { missingAnswers } from "@/lib/exercises";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin } = authed;

  const courseId = Number(new URL(req.url).searchParams.get("courseId"));
  if (!Number.isInteger(courseId)) {
    return NextResponse.json({ error: "missing_course" }, { status: 400 });
  }

  const { data, error } = await admin
    .from("exercise_sets")
    .select("id, course_id, title, book_ref, sort_index, is_published, questions, video_storage_key, updated_at")
    .eq("course_id", courseId)
    .order("sort_index", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) {
    console.error("[admin/exercises] list failed", error.message);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }

  const ids = (data ?? []).map((r) => r.id as string);
  const counts = new Map<string, { attempts: number; students: Set<string> }>();
  if (ids.length > 0) {
    const { data: attempts } = await admin
      .from("exercise_attempts")
      .select("set_id, user_id")
      .in("set_id", ids);
    for (const a of attempts ?? []) {
      const c = counts.get(a.set_id as string) ?? { attempts: 0, students: new Set<string>() };
      c.attempts += 1;
      c.students.add(a.user_id as string);
      counts.set(a.set_id as string, c);
    }
  }

  return NextResponse.json({
    sets: (data ?? []).map((raw) => {
      const row = toSetRow(raw);
      const c = counts.get(row.id);
      return {
        id: row.id,
        title: row.title,
        book_ref: row.book_ref,
        sort_index: row.sort_index,
        is_published: row.is_published,
        question_count: row.questions.length,
        missing_answers: missingAnswers(row.questions).length,
        has_video: !!row.video_storage_key,
        attempts: c?.attempts ?? 0,
        students: c?.students.size ?? 0,
        updated_at: row.updated_at,
      };
    }),
  });
}

export async function POST(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin, user } = authed;

  const body = (await req.json().catch(() => null)) as { courseId?: number; title?: string } | null;
  const courseId = Number(body?.courseId);
  const title = typeof body?.title === "string" ? body.title.trim().slice(0, 200) : "";
  if (!Number.isInteger(courseId) || !title) {
    return NextResponse.json({ error: "missing_fields" }, { status: 400 });
  }

  // New sets go to the end of the list.
  const { data: last } = await admin
    .from("exercise_sets")
    .select("sort_index")
    .eq("course_id", courseId)
    .order("sort_index", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await admin
    .from("exercise_sets")
    .insert({ course_id: courseId, title, sort_index: ((last?.sort_index as number) ?? -1) + 1 })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[admin/exercises] create failed", error?.message);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }

  await logAdminAction(admin, user.id, {
    action: "exercise.create",
    targetType: "exercise_set",
    targetId: data.id as string,
    details: { courseId },
  });
  return NextResponse.json({ id: data.id });
}
