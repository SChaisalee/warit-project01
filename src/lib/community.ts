// LINE Open Chat links (one per course). Client-safe: shared by the admin
// form and the API routes. The links themselves live only in the
// course_community table and reach students through /api/community.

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
