// Server-only helpers for exercise sets: who may open a course's exercises, and
// the row shape the API routes read. exercise_sets / exercise_attempts have RLS
// with no policies, so only the service-role client can touch them; every route
// must call courseAccess() (or requireAdmin) before reading anything.
import type { SupabaseClient } from "@supabase/supabase-js";
import { isPreorder } from "./preorder";
import { normalizeQuestions, type ExerciseQuestion } from "./exercises";

export const SET_COLUMNS =
  "id, course_id, title, book_ref, sort_index, is_published, questions, video_storage_key, video_size_bytes, video_duration_seconds, video_uploaded_at, created_at, updated_at";

export type ExerciseSetRow = {
  id: string;
  course_id: number;
  title: string;
  book_ref: string | null;
  sort_index: number;
  is_published: boolean;
  questions: ExerciseQuestion[];
  video_storage_key: string | null;
  video_size_bytes: number | null;
  video_duration_seconds: number | null;
  video_uploaded_at: string | null;
  created_at: string;
  updated_at: string;
};

export function toSetRow(raw: Record<string, unknown>): ExerciseSetRow {
  return { ...(raw as ExerciseSetRow), questions: normalizeQuestions(raw.questions) };
}

/**
 * May this user open the course's exercises? Admins always; otherwise the
 * user must own the course and it must not be a pre-order that hasn't opened
 * (allowPreorder skips that last check, e.g. for the course's LINE group).
 */
export async function courseAccess(
  admin: SupabaseClient,
  userId: string,
  courseId: number,
  opts: { allowPreorder?: boolean } = {}
): Promise<{ ok: boolean; isAdmin: boolean }> {
  const { data: profile } = await admin
    .from("profiles")
    .select("is_admin")
    .eq("id", userId)
    .maybeSingle();
  if (profile?.is_admin) return { ok: true, isAdmin: true };
  if (isPreorder(courseId) && !opts.allowPreorder) return { ok: false, isAdmin: false };
  const { data: owned } = await admin
    .from("user_courses")
    .select("course_id")
    .eq("user_id", userId)
    .eq("course_id", courseId)
    .maybeSingle();
  return { ok: !!owned, isAdmin: false };
}
