import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { authenticateAdmin } from "@/lib/admin-server";
import { courses as staticCourses } from "@/lib/data";
import { MAX_COURSE_FILE_BYTES, courseFileKeyPrefix } from "@/lib/course-files";
import {
  startMultipartUpload,
  presignPartUrls,
} from "@/lib/r2-server";

export const runtime = "nodejs";

// 8 MB matches the lower bound for S3-compat multipart parts (5 MB) with
// some headroom; gives ~125 parts for a 1 GB file.
const DEFAULT_PART_SIZE = 8 * 1024 * 1024;

type Body = {
  // Either attach to an existing lesson row, or upload a course-level
  // preview clip (kind === "preview" + previewCourseId).
  // "file" = a study PDF for the course (courseId), saved in course_files on complete.
  kind?: "lesson" | "preview" | "exercise" | "file";
  courseId?: number;       // course for a study file
  lessonId?: string;       // existing public.lessons row to attach to
  previewCourseId?: number; // course_id for a course-level preview clip
  exerciseSetId?: string;  // exercise_sets row for an answer clip
  filename: string;        // original filename, for content-type hint
  contentType?: string;    // e.g. "video/mp4"
  totalSize: number;       // bytes — used to compute part count
};

export async function POST(req: Request) {
  const authed = await authenticateAdmin(req);
  if ("error" in authed) {
    return NextResponse.json(
      { error: authed.error },
      { status: authed.error === "unauthorized" ? 401 : 403 }
    );
  }
  const { admin } = authed;

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  if (!body.totalSize || body.totalSize <= 0) {
    return NextResponse.json({ error: "missing_fields" }, { status: 400 });
  }
  if (body.kind === "file") {
    // Study PDF: 50 MB max, stored under course-<id>/files/<uuid>.pdf. The
    // complete step checks the real bytes before anything is saved.
    if (body.totalSize > MAX_COURSE_FILE_BYTES) {
      return NextResponse.json({ error: "file_too_large" }, { status: 400 });
    }
    if (body.contentType && body.contentType !== "application/pdf") {
      return NextResponse.json({ error: "invalid_content_type" }, { status: 400 });
    }
    const courseId = Number(body.courseId);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      return NextResponse.json({ error: "missing_course" }, { status: 400 });
    }
    if (!staticCourses.some((c) => c.id === courseId)) {
      const { data: course } = await admin.from("courses").select("id").eq("id", courseId).maybeSingle();
      if (!course) return NextResponse.json({ error: "course_not_found" }, { status: 404 });
    }
    const fileKey = `${courseFileKeyPrefix(courseId)}${randomUUID()}.pdf`;
    try {
      const uploadId = await startMultipartUpload(fileKey, "application/pdf");
      const partCount = Math.ceil(body.totalSize / DEFAULT_PART_SIZE);
      const urls = await presignPartUrls(fileKey, uploadId, partCount);
      return NextResponse.json({ key: fileKey, uploadId, partSize: DEFAULT_PART_SIZE, partCount, urls });
    } catch (e) {
      console.error("[upload/init] course file init failed", e);
      return NextResponse.json({ error: "upload_init_failed" }, { status: 502 });
    }
  }

  const MAX_SIZE = 10 * 1024 * 1024 * 1024; // 10 GB
  if (body.totalSize > MAX_SIZE) {
    return NextResponse.json({ error: "file_too_large" }, { status: 400 });
  }

  const contentTypeHeader = body.contentType || "video/mp4";
  if (!contentTypeHeader.startsWith("video/")) {
    return NextResponse.json({ error: "invalid_content_type" }, { status: 400 });
  }

  const isPreview = body.kind === "preview";
  const ts = Date.now();
  let key: string;

  if (body.kind === "exercise") {
    if (!body.exerciseSetId) {
      return NextResponse.json({ error: "missing_fields" }, { status: 400 });
    }
    const { data: set } = await admin
      .from("exercise_sets")
      .select("id, course_id")
      .eq("id", body.exerciseSetId)
      .maybeSingle();
    if (!set) {
      return NextResponse.json({ error: "exercise_not_found" }, { status: 404 });
    }
    key = `course-${set.course_id}/exercise-${set.id}-${ts}.mp4`;
  } else if (isPreview) {
    const courseId = Number(body.previewCourseId);
    if (!Number.isFinite(courseId)) {
      return NextResponse.json({ error: "missing_course" }, { status: 400 });
    }
    key = `course-${courseId}/preview-${ts}.mp4`;
  } else {
    if (!body.lessonId) {
      return NextResponse.json({ error: "missing_fields" }, { status: 400 });
    }
    // Look up the lesson — also tells us course_id for the storage key
    const { data: lesson, error: lessonErr } = await admin
      .from("lessons")
      .select("id, course_id, global_index")
      .eq("id", body.lessonId)
      .single();

    if (lessonErr || !lesson) {
      return NextResponse.json({ error: "lesson_not_found" }, { status: 404 });
    }
    // Storage key. Include a timestamp so re-uploads don't collide and the old
    // file remains until we explicitly delete it.
    key = `course-${lesson.course_id}/lesson-${lesson.global_index}-${ts}.mp4`;
  }

  const contentType = contentTypeHeader;

  // Init multipart on R2
  let uploadId: string;
  try {
    uploadId = await startMultipartUpload(key, contentType);
  } catch (e) {
    console.error("[upload/init] startMultipartUpload failed", e);
    return NextResponse.json({ error: "upload_init_failed" }, { status: 502 });
  }

  // Compute part plan + pre-sign every part. Browser will PUT them in
  // parallel and only return ETags to the complete endpoint.
  const partSize = DEFAULT_PART_SIZE;
  const partCount = Math.ceil(body.totalSize / partSize);
  let urls: string[];
  try {
    urls = await presignPartUrls(key, uploadId, partCount);
  } catch (e) {
    console.error("[upload/init] presignPartUrls failed", e);
    return NextResponse.json({ error: "upload_init_failed" }, { status: 502 });
  }

  return NextResponse.json({
    key,
    uploadId,
    partSize,
    partCount,
    urls,
  });
}
