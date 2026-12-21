// Student: GET /api/course-files/:id → { url } — a 5-minute signed R2 link
// that downloads the PDF under its original name. Owners of the course and
// admins only; rate-limited per user.
import { NextResponse } from "next/server";
import { authenticateRequest, adminClient } from "@/lib/auth-server";
import { courseAccess } from "@/lib/exercises-server";
import { presignDownloadUrl } from "@/lib/r2-server";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const DOWNLOAD_LIMIT = 30;
const DOWNLOAD_WINDOW_MS = 60_000;

export async function GET(req: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const authed = await authenticateRequest(req);
  if (!authed) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const limit = await checkRateLimit(`course-file:${authed.user.id}`, DOWNLOAD_LIMIT, DOWNLOAD_WINDOW_MS);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
    );
  }

  const { fileId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(fileId)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const admin = adminClient();
  const { data: file } = await admin
    .from("course_files")
    .select("course_id, storage_key, file_name")
    .eq("id", fileId)
    .maybeSingle();
  if (!file) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const access = await courseAccess(admin, authed.user.id, file.course_id as number);
  if (!access.ok) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  try {
    const url = await presignDownloadUrl(file.storage_key as string, 5 * 60, {
      downloadName: file.file_name as string,
      contentType: "application/pdf",
    });
    return NextResponse.json({ url }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error("[course-files] presign failed", e);
    return NextResponse.json({ error: "presign_failed" }, { status: 502 });
  }
}
