// Returns a time-limited signed URL for the lesson's video.
// Access is only granted to the lesson's course owner (entitlement) or to
// preview lessons that are marked is_preview = true. Owners of a course whose
// classes haven't started yet (src/lib/preorder.ts) have to wait, like on /learn.
import { NextResponse } from "next/server";
import { authenticateRequest, adminClient } from "@/lib/auth-server";
import { videoPlaybackUrl } from "@/lib/video-cdn";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { isPreorder } from "@/lib/preorder";

export const runtime = "nodejs";

// Generous per-IP cap. Normal use is ~1 call per lesson switch (+1/hr refresh);
// this only stops someone hammering the unauthenticated preview branch. With
// the shared (Redis) counter a whole classroom behind one school IP shares it,
// hence the headroom.
const VIDEO_LIMIT = 120;
const VIDEO_WINDOW_MS = 60_000;

export async function GET(
  req: Request,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  const limit = await checkRateLimit(`lesson-video:${clientIp(req)}`, VIDEO_LIMIT, VIDEO_WINDOW_MS);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
    );
  }

  const { lessonId } = await params;

  // Every step is a round trip from Vercel (Singapore) to Supabase (Tokyo),
  // so independent ones run together: the lesson + the caller's identity,
  // then their admin flag + entitlement.
  const admin = adminClient();
  const [{ data: lesson, error: lessonErr }, authed] = await Promise.all([
    admin
      .from("lessons")
      .select("course_id, video_storage_key, is_preview")
      .eq("id", lessonId)
      .single(),
    authenticateRequest(req),
  ]);

  if (lessonErr || !lesson) {
    return NextResponse.json({ error: "lesson_not_found" }, { status: 404 });
  }
  if (!lesson.video_storage_key) {
    return NextResponse.json({ error: "no_video" }, { status: 404 });
  }

  // Preview lessons don't require auth
  if (!lesson.is_preview) {
    if (!authed) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    // Admins can stream any video so they can verify uploads without having
    // to buy their own course; everyone else needs the course. (Service role,
    // so RLS doesn't get in the way; identity was checked via the token.)
    const [{ data: adminCheck }, { data: entitlement }] = await Promise.all([
      admin.from("profiles").select("is_admin").eq("id", authed.user.id).maybeSingle(),
      admin
        .from("user_courses")
        .select("course_id")
        .eq("user_id", authed.user.id)
        .eq("course_id", lesson.course_id)
        .maybeSingle(),
    ]);

    if (!adminCheck?.is_admin) {
      if (!entitlement) {
        return NextResponse.json({ error: "forbidden" }, { status: 403 });
      }
      if (isPreorder(lesson.course_id as number)) {
        return NextResponse.json({ error: "not_started" }, { status: 403 });
      }
    }
  }

  let url: string;
  try {
    url = await videoPlaybackUrl(lesson.video_storage_key, 60 * 60);
  } catch (e) {
    console.error("[lesson-video] presign failed", e);
    return NextResponse.json({ error: "presign_failed" }, { status: 502 });
  }
  return NextResponse.json({
    url,
    // Hint to the client when to refetch (slightly before expiry)
    expires_at: new Date(Date.now() + 55 * 60 * 1000).toISOString(),
  });
}
