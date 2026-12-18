// Admin: remove a set's answer clip (R2 object + DB columns).
import { NextResponse } from "next/server";
import { requireAdmin, UUID_RE } from "@/lib/admin-route";
import { logAdminAction } from "@/lib/admin-audit";
import { deleteObject } from "@/lib/r2-server";

export const runtime = "nodejs";

export async function DELETE(req: Request, { params }: { params: Promise<{ setId: string }> }) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin, user } = authed;
  const { setId } = await params;
  if (!UUID_RE.test(setId)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { data: row } = await admin
    .from("exercise_sets")
    .select("video_storage_key")
    .eq("id", setId)
    .maybeSingle();
  if (!row) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!row.video_storage_key) return NextResponse.json({ ok: true });

  try {
    await deleteObject(row.video_storage_key as string);
  } catch (e) {
    console.error("[admin/exercise-video] R2 delete failed", e);
    return NextResponse.json({ error: "r2_delete_failed" }, { status: 502 });
  }

  const { error } = await admin
    .from("exercise_sets")
    .update({
      video_storage_key: null,
      video_size_bytes: null,
      video_duration_seconds: null,
      video_uploaded_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", setId);
  if (error) return NextResponse.json({ error: "db_update_failed" }, { status: 500 });

  await logAdminAction(admin, user.id, {
    action: "exercise_video.delete",
    targetType: "exercise_set",
    targetId: setId,
  });
  return NextResponse.json({ ok: true });
}
