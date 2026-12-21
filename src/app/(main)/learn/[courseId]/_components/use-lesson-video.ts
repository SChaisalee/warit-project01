import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type R2VideoState = { lessonId: string | null; url: string | null; error: string | null };

// A failed refresh keeps the link that is already playing for that lesson.
function videoError(v: R2VideoState, lessonId: string, error: string): R2VideoState {
  return { lessonId, url: v.lessonId === lessonId ? v.url : null, error };
}

// Signed playback link for the active lesson's uploaded video. Keyed on the
// user's id, not the user object: a re-announced session must not fetch a new
// link (a new src restarts the player). `retry` clears the error and asks again.
export function useLessonVideo(
  userId: string | undefined,
  activeDbId: string | undefined,
  activeHasR2: boolean | undefined
) {
  // R2 signed URL for the active lesson — refetched whenever the active
  // lesson changes (and refreshed before the 1-hour URL expires).
  // Kept with the lesson id it belongs to, so switching lessons drops the old
  // link at once and a refresh tick can swap the URL in place without flicker.
  const [r2Video, setR2Video] = useState<R2VideoState>({
    lessonId: null,
    url: null,
    error: null,
  });
  // Bumped by a timer to re-fetch the signed URL before it expires.
  const [r2RefreshTick, setR2RefreshTick] = useState(0);
  const r2ForLesson = r2Video.lessonId === (activeDbId ?? null);
  const r2VideoUrl = r2ForLesson ? r2Video.url : null;
  const r2VideoError = r2ForLesson ? r2Video.error : null;

  useEffect(() => {
    if (!userId || !activeDbId || !activeHasR2) return;
    let active = true;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session || !active) return;
      try {
        const res = await fetch(`/api/lesson-video/${activeDbId}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: "no-store",
        });
        if (!active) return;
        if (!res.ok) {
          setR2Video((v) => videoError(v, activeDbId, "ไม่สามารถโหลดวิดีโอ"));
          return;
        }
        const json = (await res.json()) as {
          url: string;
          expires_at?: string;
        };
        if (!active) return;
        setR2Video({ lessonId: activeDbId, url: json.url, error: null });
        // Schedule a refresh ~1 min before the signed URL expires so long
        // videos / long sessions never hit a dead URL mid-playback.
        const msUntilExpiry = json.expires_at
          ? new Date(json.expires_at).getTime() - Date.now()
          : 55 * 60 * 1000;
        const refreshInMs = Math.max(30_000, msUntilExpiry - 60_000);
        refreshTimer = setTimeout(() => {
          if (active) setR2RefreshTick((t) => t + 1);
        }, refreshInMs);
      } catch {
        if (active) setR2Video((v) => videoError(v, activeDbId, "เครือข่ายมีปัญหา"));
      }
    })();
    return () => {
      active = false;
      if (refreshTimer) clearTimeout(refreshTimer);
    };
  }, [userId, activeDbId, activeHasR2, r2RefreshTick]);

  const retry = () => {
    setR2Video((v) => ({ ...v, error: null }));
    setR2RefreshTick((t) => t + 1);
  };
  return { url: r2VideoUrl, error: r2VideoError, retry };
}
