"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ChevronRight,
  Loader2,
  Sparkles,
  AlertCircle,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";
import { courses as catalog } from "@/lib/data";
import type { Course } from "@/lib/data";
import { loadCourseById } from "@/lib/courses-db";
import { uploadFileMultipart } from "@/lib/multipart-upload-client";
import { type ChapterRow, type LessonRow, type LessonUploadState } from "./_components/types";
import { getToken } from "./_components/helpers";
import { ChapterCard } from "./_components/ChapterCard";

export default function AdminLessonsPage() {
  const { id } = useParams<{ id: string }>();
  const courseId = Number(id);
  const [course, setCourse] = useState<Course | undefined | null>(() =>
    catalog.find((c) => c.id === courseId)
  );
  useEffect(() => {
    if (course !== undefined) return;
    let active = true;
    (async () => {
      const found = await loadCourseById(catalog, supabase, courseId);
      if (active) setCourse(found);
    })();
    return () => {
      active = false;
    };
  }, [course, courseId]);

  const [chapters, setChapters] = useState<ChapterRow[] | null>(null);
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [seeding, setSeeding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploads, setUploads] = useState<Record<string, LessonUploadState>>({});

  const fetchData = useCallback(async () => {
    const [chRes, lsRes] = await Promise.all([
      supabase
        .from("chapters")
        .select("*")
        .eq("course_id", courseId)
        .order("chapter_index", { ascending: true }),
      supabase
        .from("lessons")
        .select("*")
        .eq("course_id", courseId)
        .order("global_index", { ascending: true }),
    ]);
    if (chRes.error) return setError(chRes.error.message);
    if (lsRes.error) return setError(lsRes.error.message);
    setChapters((chRes.data as ChapterRow[]) ?? []);
    setLessons((lsRes.data as LessonRow[]) ?? []);
  }, [courseId]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  // ── Mutations ──────────────────────────────────────────────────────────
  const apiCall = useCallback(
    async (path: string, method: string, body?: unknown) => {
      const token = await getToken();
      const res = await fetch(path, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.detail ?? json.error ?? `${method} ${path} failed`);
      }
      return json;
    },
    []
  );

  const run = useCallback(
    async (fn: () => Promise<unknown>) => {
      setError(null);
      setBusy(true);
      try {
        await fn();
        await fetchData();
      } catch (e) {
        setError(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
      } finally {
        setBusy(false);
      }
    },
    [fetchData]
  );

  const handleSeed = async () => {
    setSeeding(true);
    setError(null);
    try {
      await apiCall(`/api/admin/seed-lessons/${courseId}`, "POST");
      await fetchData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Seed failed");
    } finally {
      setSeeding(false);
    }
  };

  const addChapter = () =>
    run(() => apiCall("/api/admin/chapters", "POST", { courseId }));

  const renameChapter = (chapterId: string, title: string) =>
    run(() => apiCall(`/api/admin/chapters/${chapterId}`, "PATCH", { title }));

  const deleteChapter = (chapter: ChapterRow) => {
    const count = lessons.filter(
      (l) => l.chapter_index === chapter.chapter_index
    ).length;
    if (
      !window.confirm(
        `ลบบท "${chapter.title}" ใช่หรือไม่?\nบทเรียน ${count} บท และวิดีโอทั้งหมดในบทนี้จะถูกลบถาวร`
      )
    )
      return;
    void run(() => apiCall(`/api/admin/chapters/${chapter.id}`, "DELETE"));
  };

  const addLesson = (chapterId: string) =>
    run(() => apiCall("/api/admin/lessons", "POST", { chapterId }));

  const patchLesson = (lessonId: string, patch: Partial<LessonRow>) =>
    run(() => apiCall(`/api/admin/lessons/${lessonId}`, "PATCH", patch));

  const deleteLesson = (lesson: LessonRow) => {
    if (
      !window.confirm(
        `ลบบทเรียน "${lesson.title}" ใช่หรือไม่?\nวิดีโอที่อัปโหลดไว้จะถูกลบถาวร`
      )
    )
      return;
    void run(() => apiCall(`/api/admin/lessons/${lesson.id}`, "DELETE"));
  };

  // ── Video upload ───────────────────────────────────────────────────────
  const startUpload = async (lesson: LessonRow, file: File) => {
    setUploads((u) => ({ ...u, [lesson.id]: { phase: "uploading" } }));
    try {
      const token = await getToken();
      const handle = uploadFileMultipart({
        file,
        lessonId: lesson.id,
        accessToken: token,
        onProgress: (progress) =>
          setUploads((u) => ({
            ...u,
            [lesson.id]: { phase: "uploading", progress, handle },
          })),
      });
      setUploads((u) => ({
        ...u,
        [lesson.id]: { phase: "uploading", handle },
      }));
      await handle.promise;
      setUploads((u) => ({ ...u, [lesson.id]: { phase: "complete" } }));
      await fetchData();
    } catch (e) {
      setUploads((u) => ({
        ...u,
        [lesson.id]: {
          phase: "error",
          error: e instanceof Error ? e.message : "Upload failed",
        },
      }));
    }
  };

  const cancelUpload = (lessonId: string) => {
    setUploads((u) => {
      u[lessonId]?.handle?.cancel();
      return { ...u, [lessonId]: { phase: "idle" } };
    });
  };

  const deleteVideo = (lesson: LessonRow) => {
    if (
      !window.confirm(
        `ลบวิดีโอของบทเรียน "${lesson.title}" ใช่หรือไม่?\nไฟล์จะถูกลบจาก R2 แต่บทเรียนยังอยู่`
      )
    )
      return;
    void run(() =>
      apiCall(`/api/admin/lesson-video/${lesson.id}`, "DELETE")
    );
  };

  if (course === undefined) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 text-brand-600 animate-spin" />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-night-ink mb-3">ไม่พบคอร์ส</h1>
        <Button
          render={<Link href="/admin" />}
          nativeButton={false}
          className="bg-brand-700 hover:bg-brand-800 text-white"
        >
          กลับหน้า Admin
        </Button>
      </div>
    );
  }

  const isEmpty = chapters !== null && chapters.length === 0;

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      <div className="border-b border-white/10">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-4">
          <nav className="flex items-center gap-1.5 text-sm text-night-muted">
            <Link href="/" className="hover:text-night-ink transition-colors">
              หน้าแรก
            </Link>
            <ChevronRight className="h-4 w-4" />
            <Link href="/admin" className="hover:text-night-ink transition-colors">
              Admin
            </Link>
            <ChevronRight className="h-4 w-4" />
            <Link
              href={`/admin/courses/${course.id}`}
              className="hover:text-night-ink transition-colors truncate max-w-[20ch]"
            >
              {course.title}
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="text-night-ink font-medium">บทเรียน</span>
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-8 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 border-0 mb-3">
              จัดการบทเรียน
            </Badge>
            <h1 className="text-3xl font-bold text-night-ink mb-2">
              {course.title}
            </h1>
            <p className="text-night-body max-w-2xl">
              เพิ่ม/ลบบทและบทเรียน แก้ชื่อ-คำอธิบาย และอัปโหลดวิดีโอของแต่ละบท —
              เวลาของแต่ละบทจะอัปเดตอัตโนมัติตามวิดีโอที่อัปโหลด
            </p>
          </div>
          {!isEmpty && chapters !== null && (
            <Button
              onClick={addChapter}
              disabled={busy}
              className="bg-brand-700 hover:bg-brand-800 text-white flex-shrink-0"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              เพิ่มบท
            </Button>
          )}
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {chapters === null ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 text-brand-600 animate-spin" />
          </div>
        ) : isEmpty ? (
          <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-white/80 p-10 sm:p-12 text-center">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-brand-100 flex items-center justify-center mb-5">
              <Sparkles className="h-8 w-8 text-brand-700" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              ยังไม่มีบทเรียนสำหรับคอร์สนี้
            </h2>
            <p className="text-slate-600 mb-6 max-w-md mx-auto">
              สร้างโครงสร้างอัตโนมัติตามจำนวนบทของคอร์ส แล้วค่อยแก้ไขทีหลัง
              หรือจะเริ่มสร้างบทเองตั้งแต่ต้นก็ได้
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                onClick={handleSeed}
                disabled={seeding || busy}
                className="bg-brand-700 hover:bg-brand-800 text-white"
              >
                {seeding ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                    กำลังสร้าง...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-1.5" />
                    สร้างอัตโนมัติ ({course.lessons} บทเรียน)
                  </>
                )}
              </Button>
              <Button
                onClick={addChapter}
                disabled={busy}
                variant="outline"
                className="border-brand-200 text-brand-700 hover:bg-brand-50"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                เริ่มสร้างบทเอง
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {chapters.map((chapter) => {
              const chapterLessons = lessons
                .filter((l) => l.chapter_index === chapter.chapter_index)
                .sort((a, b) => a.lesson_index - b.lesson_index);
              return (
                <ChapterCard
                  key={chapter.id}
                  chapter={chapter}
                  lessons={chapterLessons}
                  uploads={uploads}
                  busy={busy}
                  onRename={renameChapter}
                  onDelete={deleteChapter}
                  onAddLesson={addLesson}
                  onPatchLesson={patchLesson}
                  onDeleteLesson={deleteLesson}
                  onUpload={startUpload}
                  onCancelUpload={cancelUpload}
                  onDeleteVideo={deleteVideo}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

