// PATCH /api/admin/course-files/:id — { title } renames, { move: "up" | "down" }
// swaps it with its neighbour. DELETE removes the row and the PDF in R2.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-route";
import { deleteObject } from "@/lib/r2-server";
import { MAX_FILE_TITLE } from "@/lib/course-files";

export const runtime = "nodejs";

const UUID = /^[0-9a-f-]{36}$/;

export async function PATCH(req: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin } = authed;
  const { fileId } = await params;
  if (!UUID.test(fileId)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const body = (await req.json().catch(() => null)) as { title?: unknown; move?: unknown } | null;
  const { data: file } = await admin
    .from("course_files")
    .select("id, course_id, sort_index, created_at")
    .eq("id", fileId)
    .maybeSingle();
  if (!file) return NextResponse.json({ error: "not_found" }, { status: 404 });

  if (typeof body?.title === "string") {
    const title = body.title.replace(/\s+/g, " ").trim();
    if (!title || title.length > MAX_FILE_TITLE) {
      return NextResponse.json({ error: "invalid_title" }, { status: 400 });
    }
    const { error } = await admin.from("course_files").update({ title }).eq("id", fileId);
    if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (body?.move === "up" || body?.move === "down") {
    // Renumber the whole list in its current order, then swap the two rows,
    // so equal or missing sort values can't make a move do nothing.
    const { data: all, error } = await admin
      .from("course_files")
      .select("id")
      .eq("course_id", file.course_id)
      .order("sort_index")
      .order("created_at");
    if (error || !all) return NextResponse.json({ error: "db_error" }, { status: 500 });
    const ids = all.map((r) => r.id as string);
    const i = ids.indexOf(fileId);
    const j = body.move === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= ids.length) return NextResponse.json({ ok: true });
    [ids[i], ids[j]] = [ids[j], ids[i]];
    const results = await Promise.all(
      ids.map((id, idx) => admin.from("course_files").update({ sort_index: idx }).eq("id", id))
    );
    if (results.some((r) => r.error)) return NextResponse.json({ error: "db_error" }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "invalid_body" }, { status: 400 });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin } = authed;
  const { fileId } = await params;
  if (!UUID.test(fileId)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { data: file } = await admin
    .from("course_files")
    .select("id, storage_key")
    .eq("id", fileId)
    .maybeSingle();
  if (!file) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { error } = await admin.from("course_files").delete().eq("id", fileId);
  if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });
  try {
    await deleteObject(file.storage_key as string);
  } catch (e) {
    // The row is gone, so nobody can reach the PDF any more; just log it.
    console.error("[admin/course-files] R2 delete failed", file.storage_key, e);
  }
  return NextResponse.json({ ok: true });
}
