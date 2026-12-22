// GET/PUT handlers for an admin-set link of a course (LINE Open Chat, Zoom).
// Each kind has its own service-role-only table; PUT { url: "" } clears it.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-route";
import { logAdminAction, type AuditAction } from "@/lib/admin-audit";

type Ctx = { params: Promise<{ courseId: string }> };

async function courseIdOf(params: Ctx["params"]): Promise<number | null> {
  const n = Number((await params).courseId);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function courseLinkHandlers(opts: {
  table: "course_community" | "course_zoom";
  column: "openchat_url" | "zoom_url";
  isValid: (url: string) => boolean;
  action: AuditAction;
}) {
  const { table, column, isValid, action } = opts;

  async function GET(req: Request, { params }: Ctx) {
    const authed = await requireAdmin(req);
    if (authed instanceof NextResponse) return authed;
    const courseId = await courseIdOf(params);
    if (courseId === null) return NextResponse.json({ error: "not_found" }, { status: 404 });

    const { data, error } = await authed.admin.from(table).select("*").eq("course_id", courseId).maybeSingle();
    if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });
    return NextResponse.json({ url: data?.[column] ?? "", updatedAt: data?.updated_at ?? null });
  }

  async function PUT(req: Request, { params }: Ctx) {
    const authed = await requireAdmin(req);
    if (authed instanceof NextResponse) return authed;
    const courseId = await courseIdOf(params);
    if (courseId === null) return NextResponse.json({ error: "not_found" }, { status: 404 });

    const body = (await req.json().catch(() => null)) as { url?: unknown } | null;
    const url = typeof body?.url === "string" ? body.url.trim() : null;
    if (url === null) return NextResponse.json({ error: "bad_request" }, { status: 400 });
    if (url !== "" && !isValid(url)) return NextResponse.json({ error: "invalid_url" }, { status: 400 });

    const { admin, user } = authed;
    const { error } =
      url === ""
        ? await admin.from(table).delete().eq("course_id", courseId)
        : await admin
            .from(table)
            .upsert({ course_id: courseId, [column]: url, updated_at: new Date().toISOString(), updated_by: user.id });
    if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });

    await logAdminAction(admin, user.id, {
      action,
      targetType: "course",
      targetId: courseId,
      details: { cleared: url === "" },
    });
    return NextResponse.json({ ok: true });
  }

  return { GET, PUT };
}
