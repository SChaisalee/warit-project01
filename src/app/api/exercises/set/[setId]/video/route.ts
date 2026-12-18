// Student: signed URL for a set's answer clip — only after the caller has
// submitted the set at least once (admins always).
import { NextResponse } from "next/server";
import { authenticateRequest, adminClient } from "@/lib/auth-server";
import { UUID_RE } from "@/lib/admin-route";
import { presignDownloadUrl } from "@/lib/r2-server";
import { courseAccess } from "@/lib/exercises-server";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ setId: string }> }) {
  const authed = await authenticateRequest(req);
  if (!authed) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { setId } = await params;
  if (!UUID_RE.test(setId)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const admin = adminClient();
  const { data: set } = await admin
    .from("exercise_sets")
    .select("course_id, is_published, video_storage_key")
    .eq("id", setId)
    .maybeSingle();
  if (!set) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!set.video_storage_key) return NextResponse.json({ error: "no_video" }, { status: 404 });

  const access = await courseAccess(admin, authed.user.id, set.course_id as number);
  if (!access.ok) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!access.isAdmin) {
    if (!set.is_published) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const { count } = await admin
      .from("exercise_attempts")
      .select("id", { count: "exact", head: true })
      .eq("set_id", setId)
      .eq("user_id", authed.user.id);
    if (!count) return NextResponse.json({ error: "submit_first" }, { status: 403 });
  }

  try {
    const url = await presignDownloadUrl(set.video_storage_key as string, 60 * 60);
    return NextResponse.json({ url });
  } catch (e) {
    console.error("[exercise-video] presign failed", e);
    return NextResponse.json({ error: "presign_failed" }, { status: 502 });
  }
}
