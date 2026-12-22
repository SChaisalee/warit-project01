// Append-only audit trail for admin actions (public.admin_audit_log).
// Record WHAT happened and to WHICH record — never passwords, tokens, keys,
// or full personal data (store counts/filters for exports, not the rows).
import type { SupabaseClient } from "@supabase/supabase-js";

export type AuditAction =
  | "export.students"
  | "export.shipping"
  | "export.orders"
  | "export.flash"
  | "shipping.tracking"
  | "shipping.status_bulk"
  | "shipping.address"
  | "shipping.resend"
  | "delivery_photo.view"
  | "student.view"
  | "shipping.status"
  | "book.update"
  | "book.cover"
  | "course.create"
  | "course.update"
  | "course_preview.delete"
  | "lesson_video.delete"
  | "exercise.create"
  | "exercise.update"
  | "exercise.delete"
  | "exercise_video.delete"
  | "exercise.scores_view"
  | "community.update"
  | "zoom.update"
  | "course_sales.open"
  | "course_sales.close";

export type AuditEntry = {
  action: AuditAction;
  targetType?: string;
  targetId?: string | number;
  details?: Record<string, unknown>;
};

// Returns false when the row couldn't be written. Exports of personal data
// must check it and refuse; other callers log and continue.
export async function logAdminAction(
  admin: SupabaseClient,
  actorId: string,
  entry: AuditEntry
): Promise<boolean> {
  const { error } = await admin.from("admin_audit_log").insert({
    actor_id: actorId,
    action: entry.action,
    target_type: entry.targetType ?? null,
    target_id: entry.targetId === undefined ? null : String(entry.targetId).slice(0, 100),
    details: entry.details ?? {},
  });
  if (error) {
    console.error("[audit] write failed", entry.action, error.message);
    return false;
  }
  return true;
}
