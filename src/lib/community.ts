// Links only a course's buyers see: LINE Open Chat and the live-class Zoom room
// (one of each per course). Client-safe: shared by the admin forms and the API
// routes. The links themselves live only in the course_community / course_zoom
// tables and reach students through /api/community.

export const OPENCHAT_URL_MAX = 300;

/** A LINE invite link: https://line.me/… (Open Chat links are /ti/g2/…). */
export function isOpenChatUrl(raw: string): boolean {
  if (raw.length > OPENCHAT_URL_MAX) return false;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && u.hostname === "line.me" && u.pathname.length > 1;
  } catch {
    return false;
  }
}

export const ZOOM_URL_MAX = 500;

/**
 * A Zoom link students can join with (https://….zoom.us/j/…, /my/…, a register
 * page). Host start links (/s/… or a zak token) are refused: whoever opens one
 * controls the meeting.
 */
export function isZoomJoinUrl(raw: string): boolean {
  if (raw.length > ZOOM_URL_MAX) return false;
  try {
    const u = new URL(raw);
    return (
      raw.startsWith(`https://${u.hostname}/`) &&
      (u.hostname === "zoom.us" || u.hostname.endsWith(".zoom.us")) &&
      u.pathname.length > 1 &&
      !u.pathname.startsWith("/s/") &&
      !u.searchParams.has("zak")
    );
  } catch {
    return false;
  }
}
