"use client";
// Admin course page: study PDFs that students who bought the course can
// download from the course map. Upload (PDF, 50 MB max), rename, reorder,
// delete. The server re-checks size and that the file really is a PDF.
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, FileText, Loader2, Pencil, Trash2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/exercises-client";
import { supabase } from "@/lib/supabase";
import { uploadFileMultipart, type UploadHandle } from "@/lib/multipart-upload-client";
import { MAX_COURSE_FILE_BYTES, MAX_FILE_TITLE, formatFileSize, type CourseFile } from "@/lib/course-files";

type Msg = { ok: boolean; text: string } | null;

export function AdminCourseFilesSection({ courseId }: { courseId: number }) {
  const [files, setFiles] = useState<CourseFile[] | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);

  // Upload form
  const inputRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [percent, setPercent] = useState<number | null>(null);
  const handle = useRef<UploadHandle | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await apiFetch<{ files: CourseFile[] }>(`/api/admin/course-files?courseId=${courseId}`);
      setFiles(r.files);
    } catch {
      setMsg({ ok: false, text: "โหลดรายการไฟล์ไม่สำเร็จ" });
      setFiles([]);
    }
  }, [courseId]);

  useEffect(() => {
    let active = true;
    apiFetch<{ files: CourseFile[] }>(`/api/admin/course-files?courseId=${courseId}`)
      .then((r) => active && setFiles(r.files))
      .catch(() => {
        if (!active) return;
        setMsg({ ok: false, text: "โหลดรายการไฟล์ไม่สำเร็จ" });
        setFiles([]);
      });
    return () => {
      active = false;
      handle.current?.cancel();
    };
  }, [courseId]);

  const pick = (f: File | undefined) => {
    setMsg(null);
    if (!f) return;
    const isPdf = f.type === "application/pdf" || /\.pdf$/i.test(f.name);
    if (!isPdf) return setMsg({ ok: false, text: "รับเฉพาะไฟล์ PDF" });
    if (f.size > MAX_COURSE_FILE_BYTES) return setMsg({ ok: false, text: "ไฟล์ใหญ่เกิน 50 MB" });
    setPicked(f);
    setTitle(f.name.replace(/\.pdf$/i, "").slice(0, MAX_FILE_TITLE));
  };

  const resetPick = () => {
    setPicked(null);
    setTitle("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const upload = async () => {
    if (!picked) return;
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) return setMsg({ ok: false, text: "กรุณาเข้าสู่ระบบใหม่" });
    setMsg(null);
    setPercent(0);
    const h = uploadFileMultipart({
      file: picked,
      courseFile: { courseId, title: title.trim() },
      accessToken: session.access_token,
      onProgress: (p) => setPercent(p.percent),
    });
    handle.current = h;
    try {
      await h.promise;
      resetPick();
      setMsg({ ok: true, text: "อัปโหลดแล้ว นักเรียนที่ซื้อคอร์สจะเห็นไฟล์นี้" });
      await load();
    } catch (e) {
      const text = e instanceof Error ? e.message : "";
      setMsg({
        ok: false,
        text: text.includes("not_pdf")
          ? "ไฟล์นี้ไม่ใช่ PDF จริง"
          : text.includes("file_too_large")
            ? "ไฟล์ใหญ่เกิน 50 MB"
            : text === "aborted"
              ? "ยกเลิกการอัปโหลดแล้ว"
              : "อัปโหลดไม่สำเร็จ กรุณาลองใหม่",
      });
    } finally {
      handle.current = null;
      setPercent(null);
    }
  };

  const act = async (id: string, fn: () => Promise<unknown>, failText: string) => {
    setBusyId(id);
    setMsg(null);
    try {
      await fn();
      await load();
    } catch {
      setMsg({ ok: false, text: failText });
    } finally {
      setBusyId(null);
    }
  };

  const saveTitle = () => {
    if (!editing) return;
    const t = editing.title.trim();
    if (!t) return;
    void act(editing.id, () => apiFetch(`/api/admin/course-files/${editing.id}`, "PATCH", { title: t }), "เปลี่ยนชื่อไม่สำเร็จ");
    setEditing(null);
  };

  const remove = (f: CourseFile) => {
    if (!window.confirm(`ลบไฟล์ "${f.title}"? นักเรียนจะดาวน์โหลดไม่ได้อีก และกู้คืนไม่ได้`)) return;
    void act(f.id, () => apiFetch(`/api/admin/course-files/${f.id}`, "DELETE"), "ลบไม่สำเร็จ");
  };

  const uploading = percent !== null;

  return (
    <section className="bg-white/90 backdrop-blur-md rounded-3xl border border-white/80 shadow-sm p-6">
      <div className="flex items-center gap-2 mb-1">
        <FileText className="h-5 w-5 text-brand-600" />
        <h2 className="text-lg font-bold text-slate-900">ไฟล์ประกอบการเรียน (PDF)</h2>
      </div>
      <p className="text-sm text-slate-500 mb-4">
        นักเรียนที่ซื้อคอร์สนี้แล้วจะดาวน์โหลดได้จากหน้าแผนที่คอร์ส · PDF เท่านั้น ไม่เกิน 50 MB ต่อไฟล์
      </p>

      {files === null ? (
        <div className="flex h-16 items-center justify-center text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : files.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-5 text-center text-sm text-slate-500">
          ยังไม่มีไฟล์
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-100">
          {files.map((f, i) => {
            const busy = busyId === f.id;
            const isEditing = editing?.id === f.id;
            return (
              <li key={f.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                <FileText className="h-5 w-5 shrink-0 text-red-600/80" />
                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <Input
                        value={editing.title}
                        maxLength={MAX_FILE_TITLE}
                        onChange={(e) => setEditing({ id: f.id, title: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveTitle();
                          if (e.key === "Escape") setEditing(null);
                        }}
                        aria-label="ชื่อไฟล์ที่นักเรียนเห็น"
                        className="h-9"
                        autoFocus
                      />
                      <Button type="button" size="icon" variant="ghost" onClick={saveTitle} aria-label="บันทึกชื่อ">
                        <Check className="h-4 w-4" />
                      </Button>
                      <Button type="button" size="icon" variant="ghost" onClick={() => setEditing(null)} aria-label="ยกเลิก">
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <>
                      <p className="truncate text-sm font-medium text-slate-900">{f.title}</p>
                      <p className="truncate text-xs text-slate-500">
                        {f.file_name} · {formatFileSize(f.size_bytes)}
                      </p>
                    </>
                  )}
                </div>
                {!isEditing && (
                  <div className="flex shrink-0 items-center gap-1">
                    {busy && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={busy || i === 0}
                      onClick={() => act(f.id, () => apiFetch(`/api/admin/course-files/${f.id}`, "PATCH", { move: "up" }), "ย้ายไม่สำเร็จ")}
                      aria-label="เลื่อนขึ้น"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={busy || i === files.length - 1}
                      onClick={() => act(f.id, () => apiFetch(`/api/admin/course-files/${f.id}`, "PATCH", { move: "down" }), "ย้ายไม่สำเร็จ")}
                      aria-label="เลื่อนลง"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => setEditing({ id: f.id, title: f.title })}
                      aria-label="เปลี่ยนชื่อ"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => remove(f)}
                      aria-label="ลบไฟล์"
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Upload */}
      <div className="mt-4 rounded-2xl bg-slate-50 p-4">
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          id={`course-file-${courseId}`}
          onChange={(e) => pick(e.target.files?.[0])}
          disabled={uploading}
        />
        {!picked ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => inputRef.current?.click()}
            className="h-11 border-brand-200 text-brand-700 hover:bg-brand-50"
          >
            <Upload className="mr-1.5 h-4 w-4" />
            เลือกไฟล์ PDF
          </Button>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-slate-700">
              <span className="font-medium">{picked.name}</span> · {formatFileSize(picked.size)}
            </p>
            <label className="block text-sm">
              <span className="mb-1 block text-slate-600">ชื่อที่นักเรียนเห็น</span>
              <Input value={title} maxLength={MAX_FILE_TITLE} onChange={(e) => setTitle(e.target.value)} disabled={uploading} className="h-11" />
            </label>
            {uploading && (
              <div className="h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={Math.round(percent ?? 0)} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${percent}%` }} />
              </div>
            )}
            <div className="flex gap-2">
              <Button type="button" onClick={upload} disabled={uploading || !title.trim()} className="h-11 bg-brand-700 text-white hover:bg-brand-800">
                {uploading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Upload className="mr-1.5 h-4 w-4" />}
                {uploading ? `กำลังอัปโหลด ${Math.round(percent ?? 0)}%` : "อัปโหลด"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => (uploading ? handle.current?.cancel() : resetPick())}
                className="h-11 border-slate-200 text-slate-700"
              >
                ยกเลิก
              </Button>
            </div>
          </div>
        )}
      </div>

      {msg && (
        <p className={`mt-3 flex items-center gap-1 text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>
          {msg.ok && <Check className="h-4 w-4" />}
          {msg.text}
        </p>
      )}
    </section>
  );
}
