import { NextResponse } from "next/server";
import { authenticateAdmin } from "@/lib/admin-server";
import {
  completeMultipartUpload,
  abortMultipartUpload,
  headObject,
  deleteObject,
} from "@/lib/r2-server";

export const runtime = "nodejs";

type Body = {
  kind?: "lesson" | "preview" | "exercise";
  lessonId?: string;
  previewCourseId?: number;
  exerciseSetId?: string;
  key: string;
  uploadId: string;
  parts: { partNumber: number; etag: string }[];
  durationSeconds?: number;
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

  const isPreview = body.kind === "preview";
  const isExercise = body.kind === "exercise";
  if (
    !body.key ||
    !body.uploadId ||
    !Array.isArray(body.parts) ||
    body.parts.length === 0 ||
    (isExercise
      ? !body.exerciseSetId
      : isPreview
        ? !body.previewCourseId
        : !body.lessonId)
  ) {
    return NextResponse.json({ error: "missing_fields" }, { status: 400 });
  }

  try {
    await completeMultipartUpload(
      body.key,
      body.uploadId,
      body.parts.map((p) => ({
        PartNumber: p.partNumber,
        ETag: p.etag,
      }))
    );
  } catch (e) {
    console.error("[upload/complete] multipart complete failed", e);
    await abortMultipartUpload(body.key, body.uploadId);
    return NextResponse.json(
      { error: "r2_complete_failed" },
      { status: 502 }
    );
  }

  // Confirm with R2 + record the result
  const head = await headObject(body.key);
  const hasDuration =
    typeof body.durationSeconds === "number" && body.durationSeconds > 0;

  if (isExercise) {
    // Answer clip for an exercise set. The key must be one init handed out
    // for this set, so a client can't point the row at another object.
    if (!body.key.includes(`/exercise-${body.exerciseSetId}-`)) {
      return NextResponse.json({ error: "invalid_key" }, { status: 400 });
    }
    const { data: prev } = await admin
      .from("exercise_sets")
      .select("video_storage_key")
      .eq("id", body.exerciseSetId)
      .maybeSingle();
    const row: Record<string, unknown> = {
      video_storage_key: body.key,
      video_size_bytes: head?.size ?? null,
      video_uploaded_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    if (hasDuration) row.video_duration_seconds = Math.round(body.durationSeconds!);
    const { error: exErr } = await admin
      .from("exercise_sets")
      .update(row)
      .eq("id", body.exerciseSetId);
    if (exErr) {
      console.error("[upload/complete] exercise update failed", exErr);
      return NextResponse.json({ error: "db_update_failed" }, { status: 500 });
    }
    // The replaced clip is no longer referenced anywhere: remove it.
    const oldKey = prev?.video_storage_key as string | null | undefined;
    if (oldKey && oldKey !== body.key) {
      try {
        await deleteObject(oldKey);
      } catch (e) {
        console.error("[upload/complete] old exercise clip delete failed", e);
      }
    }
    return NextResponse.json({ ok: true, key: body.key, size: head?.size });
  }

  if (isPreview) {
    // Course-level preview clip → upsert course_previews.
    const row: Record<string, unknown> = {
      course_id: Number(body.previewCourseId),
      video_storage_key: body.key,
      video_size_bytes: head?.size ?? null,
      video_uploaded_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    if (hasDuration) row.duration_seconds = Math.round(body.durationSeconds!);
    const { error: upErr } = await admin
      .from("course_previews")
      .upsert(row, { onConflict: "course_id" });
    if (upErr) {
      console.error("[upload/complete] preview upsert failed", upErr);
      return NextResponse.json({ error: "db_update_failed" }, { status: 500 });
    }
    return NextResponse.json({ ok: true, key: body.key, size: head?.size });
  }

  const update: Record<string, unknown> = {
    video_storage_key: body.key,
    video_size_bytes: head?.size ?? null,
    video_uploaded_at: new Date().toISOString(),
  };
  // Only overwrite duration when we actually read one from the clip, so a
  // failed metadata read doesn't wipe a previously known runtime.
  if (hasDuration) update.duration_seconds = Math.round(body.durationSeconds!);
  const { error: updateErr } = await admin
    .from("lessons")
    .update(update)
    .eq("id", body.lessonId);

  if (updateErr) {
    console.error("[upload/complete] DB update failed", updateErr);
    return NextResponse.json(
      { error: "db_update_failed" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, key: body.key, size: head?.size });
}
