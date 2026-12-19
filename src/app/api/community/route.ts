// Student: LINE Open Chat links for courses the caller has bought.
// GET ?courseIds=10,101 → { links: { "10": "https://line.me/…" } }
// Courses the caller doesn't own (or with no link set) are simply left out.
// Pre-order buyers get the link too: they've paid, and the group is where they
// hear about the course before it opens.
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
  if (ids.length === 0) return NextResponse.json({ links: {} });

  const admin = adminClient();
  const allowed: number[] = [];
  for (const id of ids) {
    const access = await courseAccess(admin, authed.user.id, id, { allowPreorder: true });
    if (access.ok) allowed.push(id);
  }
  if (allowed.length === 0) return NextResponse.json({ links: {} });

  const { data, error } = await admin
    .from("course_community")
    .select("course_id, openchat_url")
    .in("course_id", allowed);
  if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });

  const links: Record<string, string> = {};
  for (const r of data ?? []) links[String(r.course_id)] = r.openchat_url as string;
  return NextResponse.json({ links }, { headers: { "Cache-Control": "private, no-store" } });
}
