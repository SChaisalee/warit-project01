"use client";
// Study PDFs for a course the student owns. The list and each download link
// come from /api/course-files (which checks the purchase); links last 5 min.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, FileText, Loader2, X } from "lucide-react";
import { apiFetch } from "@/lib/exercises-client";
import { formatFileSize, type CourseFile } from "@/lib/course-files";

/** The course's files; empty until loaded, and when there are none. */
export function useCourseFiles(courseId: number, enabled: boolean): CourseFile[] {
  const [files, setFiles] = useState<CourseFile[]>([]);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    apiFetch<{ files: CourseFile[] }>(`/api/course-files?courseId=${courseId}`)
      .then((r) => active && setFiles(r.files))
      .catch(() => {
        /* no files shown */
      });
    return () => {
      active = false;
    };
  }, [courseId, enabled]);
  return files;
}

function FileRow({ file }: { file: CourseFile }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const download = async () => {
    setBusy(true);
    setError(false);
    try {
      const { url } = await apiFetch<{ url: string }>(`/api/course-files/${file.id}`);
      // The link is sent as a download (Content-Disposition: attachment), so
      // the page stays where it is.
      window.location.assign(url);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white px-3 py-2.5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
        <FileText className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-900 line-clamp-2">{file.title}</p>
        <p className={`text-xs ${error ? "text-red-600" : "text-slate-500"}`}>
          {error ? "ดาวน์โหลดไม่สำเร็จ ลองใหม่อีกครั้ง" : `PDF · ${formatFileSize(file.size_bytes)}`}
        </p>
      </div>
      <button
        type="button"
        onClick={download}
        disabled={busy}
        aria-label={`ดาวน์โหลด ${file.title}`}
        className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-brand-700 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-brand-800 disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        <span className="hidden sm:inline">ดาวน์โหลด</span>
      </button>
    </li>
  );
}

/** Round "ไฟล์เรียน" button that opens the file list in a dialog. */
export function CourseFilesButton({ files, className = "" }: { files: CourseFile[]; className?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  if (files.length === 0) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="ไฟล์ประกอบการเรียน"
        title="ไฟล์ประกอบการเรียน"
        className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-brand-50 px-2.5 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-100 ${className}`}
      >
        <FileText className="h-4 w-4" />
        <span className="hidden sm:inline">ไฟล์เรียน</span>
      </button>
      {/* Portal: the map behind the button is transformed, which would pin a
          fixed overlay to the map instead of the screen. */}
      {open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="course-files-title"
            className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
            onClick={() => setOpen(false)}
          >
            <div
              className="relative flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 pb-4 pt-5">
                <div>
                  <h2 id="course-files-title" className="text-lg font-bold text-slate-900">
                    ไฟล์ประกอบการเรียน
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">ดาวน์โหลดเก็บไว้อ่านหรือพิมพ์ได้ · สำหรับผู้ซื้อคอร์สเท่านั้น โปรดอย่าแชร์ต่อ</p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="ปิด"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ul className="space-y-2 overflow-y-auto bg-slate-50/60 p-4">
                {files.map((f) => (
                  <FileRow key={f.id} file={f} />
                ))}
              </ul>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
