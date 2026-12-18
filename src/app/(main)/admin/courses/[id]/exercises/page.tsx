"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ChevronRight,
  Loader2,
  Plus,
  Pencil,
  BarChart3,
  Trash2,
  ArrowUp,
  ArrowDown,
  Video,
  AlertTriangle,
  ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { apiFetch, useCourse } from "@/lib/exercises-client";

type SetSummary = {
  id: string;
  title: string;
  book_ref: string | null;
  sort_index: number;
  is_published: boolean;
  question_count: number;
  missing_answers: number;
  has_video: boolean;
  attempts: number;
  students: number;
};

export default function AdminExercisesPage() {
  const { id } = useParams<{ id: string }>();
  const courseId = Number(id);
  const router = useRouter();
  const course = useCourse(courseId);

  const [sets, setSets] = useState<SetSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await apiFetch<{ sets: SetSummary[] }>(`/api/admin/exercises?courseId=${courseId}`);
      setSets(r.sets);
    } catch (e) {
      setError(e instanceof Error ? e.message : "โหลดไม่สำเร็จ");
    }
  }, [courseId]);

  useEffect(() => {
    let active = true;
    apiFetch<{ sets: SetSummary[] }>(`/api/admin/exercises?courseId=${courseId}`)
      .then((r) => active && setSets(r.sets))
      .catch((e) => active && setError(e instanceof Error ? e.message : "โหลดไม่สำเร็จ"));
    return () => {
      active = false;
    };
  }, [courseId]);

  const create = async () => {
    const title = newTitle.trim();
    if (!title) return setError("ตั้งชื่อชุดก่อน");
    setBusy(true);
    setError(null);
    try {
      const r = await apiFetch<{ id: string }>("/api/admin/exercises", "POST", { courseId, title });
      router.push(`/admin/courses/${courseId}/exercises/${r.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "สร้างไม่สำเร็จ");
      setBusy(false);
    }
  };

  const move = async (idx: number, dir: -1 | 1) => {
    if (!sets) return;
    const j = idx + dir;
    if (j < 0 || j >= sets.length) return;
    const next = [...sets];
    [next[idx], next[j]] = [next[j], next[idx]];
    setSets(next);
    setBusy(true);
    try {
      // Rewrite every index so ties left by deletes don't stick.
      await Promise.all(
        next.map((s, i) =>
          s.sort_index === i
            ? null
            : apiFetch(`/api/admin/exercises/${s.id}`, "PUT", { sort_index: i })
        )
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "เรียงใหม่ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (s: SetSummary) => {
    const extra = s.attempts > 0 ? `\nคะแนนของนักเรียน ${s.students} คน (${s.attempts} ครั้ง) จะถูกลบไปด้วย` : "";
    const clip = s.has_video ? "\nคลิปเฉลยจะถูกลบด้วย" : "";
    if (!window.confirm(`ลบชุด "${s.title}" ใช่หรือไม่? ลบแล้วกู้คืนไม่ได้${extra}${clip}`)) return;
    setBusy(true);
    try {
      await apiFetch(`/api/admin/exercises/${s.id}`, "DELETE");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "ลบไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  if (course === undefined) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    );
  }
  if (!course) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="mb-3 text-2xl font-bold text-night-ink">ไม่พบคอร์ส</h1>
        <Button render={<Link href="/admin" />} nativeButton={false} className="bg-brand-700 text-white hover:bg-brand-800">
          กลับหน้า Admin
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      <div className="border-b border-white/10">
        <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 lg:px-8">
          <nav className="flex items-center gap-1.5 text-sm text-night-muted">
            <Link href="/admin" className="transition-colors hover:text-night-ink">Admin</Link>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/admin/courses/${course.id}`} className="max-w-[20ch] truncate transition-colors hover:text-night-ink">
              {course.title}
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="font-medium text-night-ink">แบบฝึกหัด</span>
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <Badge className="mb-3 border-0 bg-amber-100 text-amber-800 hover:bg-amber-100">จัดการแบบฝึกหัด</Badge>
        <h1 className="mb-2 text-3xl font-bold text-night-ink">{course.title}</h1>
        <p className="mb-8 max-w-2xl text-night-body">
          สร้างกระดาษคำตอบเป็นชุด ๆ ตามโจทย์ในหนังสือ ตั้งเฉลยและคำอธิบาย แล้วอัปโหลดคลิปเฉลย
          นักเรียนจะเห็นเฉพาะชุดที่เผยแพร่แล้ว ที่แท่น &ldquo;แบบฝึกหัด&rdquo; บนแผนที่
        </p>

        <section className="mb-6 rounded-3xl border border-white/80 bg-white/90 p-5 shadow-sm backdrop-blur-md">
          <label htmlFor="new-set" className="mb-2 block text-sm font-semibold text-slate-700">
            สร้างชุดใหม่
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="new-set"
              value={newTitle}
              onChange={(e) => {
                setNewTitle(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => e.key === "Enter" && void create()}
              placeholder="ชุดที่ 1 · เซลล์"
              maxLength={200}
              className="h-10 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
            />
            <Button onClick={() => void create()} disabled={busy} className="h-10 bg-brand-700 text-white hover:bg-brand-800">
              <Plus className="mr-1.5 h-4 w-4" />
              สร้างชุด
            </Button>
          </div>
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        </section>

        {sets === null ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-brand-300" />
          </div>
        ) : sets.length === 0 ? (
          <div className="rounded-3xl border border-white/80 bg-white/90 p-10 text-center shadow-sm backdrop-blur-md">
            <ClipboardList className="mx-auto mb-3 h-10 w-10 text-brand-400" />
            <p className="font-semibold text-slate-800">ยังไม่มีแบบฝึกหัด</p>
            <p className="text-sm text-slate-500">ตั้งชื่อชุดด้านบนแล้วกด &ldquo;สร้างชุด&rdquo; เพื่อเริ่ม</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {sets.map((s, i) => (
              <li key={s.id} className="rounded-3xl border border-white/80 bg-white/90 p-4 shadow-sm backdrop-blur-md sm:p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex flex-col">
                    <button
                      type="button"
                      aria-label="เลื่อนขึ้น"
                      disabled={busy || i === 0}
                      onClick={() => void move(i, -1)}
                      className="rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="เลื่อนลง"
                      disabled={busy || i === sets.length - 1}
                      onClick={() => void move(i, 1)}
                      className="rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-base font-bold text-slate-900">{s.title}</h2>
                      {s.is_published ? (
                        <Badge className="border-0 bg-emerald-100 text-emerald-800 hover:bg-emerald-100">เผยแพร่แล้ว</Badge>
                      ) : (
                        <Badge className="border-0 bg-slate-100 text-slate-600 hover:bg-slate-100">ฉบับร่าง</Badge>
                      )}
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
                      {s.book_ref && <span>{s.book_ref}</span>}
                      <span>{s.question_count} ข้อ</span>
                      {s.has_video && (
                        <span className="inline-flex items-center gap-1">
                          <Video className="h-3.5 w-3.5" /> มีคลิปเฉลย
                        </span>
                      )}
                      <span>ทำแล้ว {s.students} คน</span>
                      {s.missing_answers > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" /> ยังไม่ตั้งเฉลย {s.missing_answers} ข้อ
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      render={<Link href={`/admin/courses/${courseId}/exercises/${s.id}`} />}
                      nativeButton={false}
                      className="bg-brand-700 text-white hover:bg-brand-800"
                    >
                      <Pencil className="mr-1.5 h-4 w-4" />
                      แก้ไข
                    </Button>
                    <Button
                      render={<Link href={`/admin/courses/${courseId}/exercises/${s.id}/scores`} />}
                      nativeButton={false}
                      className="border-0 bg-slate-100 text-slate-700 hover:bg-slate-200"
                    >
                      <BarChart3 className="mr-1.5 h-4 w-4" />
                      คะแนน
                    </Button>
                    <Button
                      onClick={() => void remove(s)}
                      disabled={busy}
                      aria-label={`ลบชุด ${s.title}`}
                      className="border-0 bg-red-50 text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
