"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, ClipboardList, RotateCw, Trophy, Video } from "lucide-react";
import { CoinIcon, formatCoins } from "@/components/coins/Coin";
import { apiFetch, ApiError, useCourse } from "@/lib/exercises-client";
import { percent } from "@/lib/exercises";
import { BackToMap, GateCard, Spinner, useLoginGate } from "@/components/exercises/ExerciseGate";

type SetItem = {
  id: string;
  title: string;
  book_ref: string | null;
  question_count: number;
  has_video: boolean;
  attempts: number;
  best: { score: number; total: number } | null;
  passed: boolean;
  pass_percent: number;
  reward_coins: number;
};

export default function ExerciseListPage() {
  const { courseId: raw } = useParams<{ courseId: string }>();
  const courseId = Number(raw);
  const { ready } = useLoginGate(`/learn/${courseId}/exercises`);
  const course = useCourse(courseId);
  const [sets, setSets] = useState<SetItem[] | undefined>(undefined);
  const [denied, setDenied] = useState<"locked" | "error" | null>(null);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    apiFetch<{ sets: SetItem[] }>(`/api/exercises/course/${courseId}`)
      .then((r) => active && setSets(r.sets))
      .catch((e) => active && setDenied(e instanceof ApiError && e.status === 403 ? "locked" : "error"));
    return () => {
      active = false;
    };
  }, [ready, courseId]);

  if (denied === "locked") {
    return <GateCard locked courseId={courseId} title="ยังเปิดแบบฝึกหัดไม่ได้" message="แบบฝึกหัดเปิดให้นักเรียนที่มีคอร์สนี้ เมื่อคอร์สเปิดเรียนแล้ว" />;
  }
  if (denied === "error") {
    return <GateCard courseId={courseId} title="โหลดแบบฝึกหัดไม่สำเร็จ" message="ลองรีเฟรชหน้านี้อีกครั้ง" />;
  }
  if (!ready || sets === undefined) return <Spinner />;

  const done = sets.filter((s) => s.passed).length;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <BackToMap href={`/learn/${courseId}`} />
      <div className="mb-6">
        <p className="text-sm font-semibold text-night-accent">{course?.title ?? ""}</p>
        <h1 className="text-3xl font-bold text-night-ink">แบบฝึกหัด</h1>
        <p className="mt-1 text-night-body">
          เปิดหนังสือตามหน้าที่บอก ทำโจทย์ แล้วมาระบายคำตอบที่นี่ ทำให้ถึงเกณฑ์ผ่านเพื่อปลดล็อกเฉลย คลิปเฉลย และรับเหรียญ
        </p>
        {sets.length > 0 && (
          <p className="mt-2 text-sm text-night-muted">
            ผ่านแล้ว {done} จาก {sets.length} ชุด
          </p>
        )}
      </div>

      {sets.length === 0 ? (
        <div className="rounded-3xl border border-white/80 bg-white/90 p-10 text-center shadow-sm backdrop-blur-md">
          <ClipboardList className="mx-auto mb-3 h-10 w-10 text-brand-400" />
          <p className="font-semibold text-slate-800">แบบฝึกหัดกำลังจะมา</p>
          <p className="text-sm text-slate-500">ผู้สอนกำลังเตรียมชุดแรก กลับมาดูใหม่เร็ว ๆ นี้</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {sets.map((s, i) => {
            const p = s.best ? percent(s.best.score, s.best.total) : null;
            return (
              <li key={s.id}>
                <Link
                  href={`/learn/${courseId}/exercises/${s.id}`}
                  className="group flex items-center gap-4 rounded-3xl border border-white/80 bg-white/90 p-4 shadow-sm backdrop-blur-md transition hover:-translate-y-0.5 hover:shadow-md sm:p-5"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-lg font-bold text-brand-700">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-slate-900">{s.title}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-slate-500">
                      {s.book_ref && (
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="h-3.5 w-3.5" /> {s.book_ref}
                        </span>
                      )}
                      <span>{s.question_count} ข้อ</span>
                      {s.has_video && (
                        <span className="inline-flex items-center gap-1">
                          <Video className="h-3.5 w-3.5" /> มีคลิปเฉลย
                        </span>
                      )}
                      {!s.passed && <span>ผ่าน {s.pass_percent}%</span>}
                      {!s.passed && s.reward_coins > 0 && (
                        <span className="inline-flex items-center gap-1 text-gold-700">
                          <CoinIcon className="h-3.5 w-3.5" /> สูงสุด {formatCoins(s.reward_coins)} เหรียญ
                        </span>
                      )}
                    </span>
                  </span>
                  {s.best && p !== null ? (
                    <span className="flex shrink-0 flex-col items-end gap-0.5">
                      {s.passed ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-sm font-bold text-emerald-800">
                          <Trophy className="h-3.5 w-3.5" /> ผ่านแล้ว {s.best.score}/{s.best.total}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-sm font-bold text-amber-800">
                          <RotateCw className="h-3.5 w-3.5" /> ยังไม่ผ่าน · {p}%
                        </span>
                      )}
                      <span className="text-xs text-slate-500">ทำแล้ว {s.attempts} ครั้ง</span>
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold-300 px-3 py-1.5 text-sm font-bold text-gold-900 shadow-[0_2px_0_#7a5a12]">
                      เริ่มทำ <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
