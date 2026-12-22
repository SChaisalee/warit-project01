// Student: LINE Open Chat and Zoom links for courses the caller has bought.
// GET ?courseIds=10,101 → { links: { "10": "https://line.me/…" }, zoom: { "10": "https://….zoom.us/…" } }
// Courses the caller doesn't own (or with no link set) are simply left out.
// Buyers get them before classes start too: the group is where they hear about
// the course, and the Zoom link appears as soon as the admin saves one.
import { NextResponse } from "next/server";
import { authenticateRequest, adminClient } from "@/lib/auth-server";
import { courseAccess } from "@/lib/exercises-server";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const authed = await authenticateRequest(req);
  if (!authed) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const ids = [
    ...new Set(
      (new URL(req.url).searchParams.get("courseIds") ?? "")
        .split(",")
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0)
    ),
  ].slice(0, 10);
  if (ids.length === 0) return NextResponse.json({ links: {}, zoom: {} });

  const admin = adminClient();
  const allowed: number[] = [];
  for (const id of ids) {
    const access = await courseAccess(admin, authed.user.id, id, { allowPreorder: true });
    if (access.ok) allowed.push(id);
  }
  if (allowed.length === 0) return NextResponse.json({ links: {}, zoom: {} });

  const [chatRes, zoomRes] = await Promise.all([
    admin.from("course_community").select("course_id, openchat_url").in("course_id", allowed),
    admin.from("course_zoom").select("course_id, zoom_url").in("course_id", allowed),
  ]);
  // One kind failing must not hide the other.
  if (chatRes.error && zoomRes.error) return NextResponse.json({ error: "db_error" }, { status: 500 });
  if (chatRes.error || zoomRes.error) console.error("[community]", (chatRes.error ?? zoomRes.error)?.message);

  const links: Record<string, string> = {};
  for (const r of chatRes.data ?? []) links[String(r.course_id)] = r.openchat_url as string;
  const zoom: Record<string, string> = {};
  for (const r of zoomRes.data ?? []) zoom[String(r.course_id)] = r.zoom_url as string;
  return NextResponse.json({ links, zoom }, { headers: { "Cache-Control": "private, no-store" } });
}
