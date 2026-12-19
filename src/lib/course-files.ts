// Study files (PDF) attached to a course. Rows live in public.course_files
// (service role only); the PDFs sit in R2 under course-<id>/files/. Students
// who own the course get a short-lived download link from /api/course-files.

export const MAX_COURSE_FILE_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_FILE_TITLE = 120;

export type CourseFile = {
  id: string;
  title: string;
  file_name: string;
  size_bytes: number;
};

/** Every real PDF starts with "%PDF-". */
export function isPdfStart(bytes: Uint8Array | null): boolean {
  if (!bytes || bytes.length < 5) return false;
  return String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-";
}

/** R2 keys a course's files may use: course-<id>/files/<uuid>.pdf */
export function courseFileKeyPrefix(courseId: number): string {
  return `course-${courseId}/files/`;
}

export function isCourseFileKey(key: string, courseId: number): boolean {
  const rest = key.startsWith(courseFileKeyPrefix(courseId)) ? key.slice(courseFileKeyPrefix(courseId).length) : "";
  return /^[0-9a-f-]{36}\.pdf$/.test(rest);
}

/** Download name: the uploaded name, kept to safe characters, always .pdf. */
export function cleanPdfName(name: string): string {
  const base = name
    .replace(/\.pdf$/i, "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 150);
  return `${base || "file"}.pdf`;
}

/** Title shown to students; defaults to the file name without ".pdf". */
export function cleanFileTitle(title: string | undefined, fileName: string): string {
  const t = (title ?? "").replace(/\s+/g, " ").trim();
  return (t || fileName.replace(/\.pdf$/i, "")).slice(0, MAX_FILE_TITLE);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
