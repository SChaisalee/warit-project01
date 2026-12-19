// Admin: read or set a course's LINE Open Chat link. PUT { url: "" } clears it.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-route";
import { logAdminAction } from "@/lib/admin-audit";
import { isOpenChatUrl } from "@/lib/community";

export const runtime = "nodejs";

async function courseIdOf(params: Promise<{ courseId: string }>): Promise<number | null> {
  const n = Number((await params).courseId);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function GET(req: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const courseId = await courseIdOf(params);
  if (courseId === null) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { data, error } = await authed.admin
    .from("course_community")
    .select("openchat_url, updated_at")
    .eq("course_id", courseId)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });
  return NextResponse.json({ url: data?.openchat_url ?? "", updatedAt: data?.updated_at ?? null });
}

export async function PUT(req: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const courseId = await courseIdOf(params);
  if (courseId === null) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const body = (await req.json().catch(() => null)) as { url?: unknown } | null;
  const url = typeof body?.url === "string" ? body.url.trim() : null;
  if (url === null) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const { admin, user } = authed;
  if (url === "") {
    const { error } = await admin.from("course_community").delete().eq("course_id", courseId);
    if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });
  } else {
    if (!isOpenChatUrl(url)) return NextResponse.json({ error: "invalid_url" }, { status: 400 });
    const { error } = await admin
      .from("course_community")
      .upsert({ course_id: courseId, openchat_url: url, updated_at: new Date().toISOString(), updated_by: user.id });
    if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  await logAdminAction(admin, user.id, {
    action: "community.update",
    targetType: "course",
    targetId: courseId,
    details: { cleared: url === "" },
  });
  return NextResponse.json({ ok: true });
}
