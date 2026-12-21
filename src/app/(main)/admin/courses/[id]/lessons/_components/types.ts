import { type UploadHandle, type UploadProgress } from "@/lib/multipart-upload-client";

export type ChapterRow = {
  id: string;
  course_id: number;
  chapter_index: number;
  title: string;
};

export type LessonRow = {
  id: string;
  course_id: number;
  chapter_index: number;
  lesson_index: number;
  global_index: number;
  title: string;
  description: string | null;
  duration_seconds: number | null;
  video_storage_key: string | null;
  video_size_bytes: number | null;
  video_uploaded_at: string | null;
  is_preview: boolean;
};

export type LessonUploadState = {
  phase: "idle" | "uploading" | "complete" | "error";
  progress?: UploadProgress;
  error?: string;
  handle?: UploadHandle;
};
