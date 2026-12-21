// GET /api/course-preview/[courseId]
// Public signed URL for a course's preview clip (no auth — previews are meant
// to be watched by prospective buyers).
import { NextResponse } from "next/server";
import { adminClient } from "@/lib/auth-server";
import { videoPlaybackUrl } from "@/lib/video-cdn";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { authenticateAdmin } from "@/lib/admin-server";

export const runtime = "nodejs";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ courseId: string }> }
) {
  const limit = await checkRateLimit(`course-preview:${clientIp(req)}`, 30, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
    );
  }

  const { courseId } = await params;
  const numericId = Number(courseId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const admin = adminClient();
  // Admin-made courses (id ≥ 100) only show their preview once published.
  if (numericId >= 100) {
    const { data: course } = await admin
      .from("courses")
      .select("is_published")
      .eq("id", numericId)
      .maybeSingle();
    if (!course?.is_published) {
      // The admin previews a draft course's clip with their own token.
      const authed = await authenticateAdmin(req);
      if ("error" in authed) {
        return NextResponse.json({ error: "no_preview" }, { status: 404 });
      }
    }
  }
  const { data, error } = await admin
    .from("course_previews")
    .select("video_storage_key")
    .eq("course_id", numericId)
    .maybeSingle();

  if (error || !data?.video_storage_key) {
    return NextResponse.json({ error: "no_preview" }, { status: 404 });
  }

  let url: string;
  try {
    url = await videoPlaybackUrl(data.video_storage_key, 60 * 60);
  } catch (e) {
    console.error("[course-preview] presign failed", e);
    return NextResponse.json({ error: "presign_failed" }, { status: 502 });
  }
  return NextResponse.json({
    url,
    expires_at: new Date(Date.now() + 55 * 60 * 1000).toISOString(),
  });
}
