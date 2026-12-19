"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronRight, Loader2, Users } from "lucide-react";
import { apiFetch, useCourse, thaiDateTime } from "@/lib/exercises-client";
import { percent } from "@/lib/exercises";

type Row = {
  user_id: string;
  name: string;
  email: string | null;
  attempts: number;
  best: { score: number; total: number };
  latest: { score: number; total: number; at: string };
  passed: boolean;
  first_at: string;
};

function ScorePill({ score, total }: { score: number; total: number }) {
  const p = percent(score, total);
  const tone =
    p >= 80 ? "bg-emerald-100 text-emerald-800" : p >= 50 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800";
  return (
    <span className={`inline-flex items-baseline gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold ${tone}`}>
      {score}/{total}
      <span className="text-xs font-normal">({p}%)</span>
    </span>
  );
}

export default function AdminExerciseScoresPage() {
  const { id, setId } = useParams<{ id: string; setId: string }>();
  const courseId = Number(id);
  const course = useCourse(courseId);
  const [data, setData] = useState<{ set: { title: string }; students: Row[] } | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    apiFetch<{ set: { title: string }; students: Row[] }>(`/api/admin/exercises/${setId}/scores`)
      .then((r) => active && setData(r))
      .catch(() => active && setData(null));
    return () => {
      active = false;
    };
  }, [setId]);

  if (data === undefined || course === undefined) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    );
  }
  if (data === null) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center text-night-ink">
        <h1 className="mb-3 text-2xl font-bold">โหลดคะแนนไม่สำเร็จ</h1>
        <Link href={`/admin/courses/${courseId}/exercises`} className="text-night-accent underline">
          กลับไปรายการแบบฝึกหัด
        </Link>
      </div>
    );
  }

  const students = data.students;
  const avgBest =
    students.length > 0
      ? Math.round(students.reduce((s, r) => s + percent(r.best.score, r.best.total), 0) / students.length)
      : 0;
  const totalAttempts = students.reduce((s, r) => s + r.attempts, 0);
  const passedCount = students.filter((r) => r.passed).length;

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      <div className="border-b border-white/10">
        <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 lg:px-8">
          <nav className="flex items-center gap-1.5 text-sm text-night-muted">
            <Link href="/admin" className="transition-colors hover:text-night-ink">Admin</Link>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/admin/courses/${courseId}`} className="max-w-[16ch] truncate transition-colors hover:text-night-ink">
              {course?.title ?? `คอร์ส ${courseId}`}
            </Link>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/admin/courses/${courseId}/exercises`} className="transition-colors hover:text-night-ink">แบบฝึกหัด</Link>
            <ChevronRight className="h-4 w-4" />
            <span className="max-w-[20ch] truncate font-medium text-night-ink">คะแนน</span>
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <h1 className="mb-1 text-2xl font-bold text-night-ink">คะแนน · {data.set.title}</h1>
        <p className="mb-6 text-night-body">คะแนนดีที่สุดและล่าสุดของนักเรียนแต่ละคน</p>

        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["นักเรียนที่ทำ", `${students.length} คน`],
            ["ผ่านแล้ว", `${passedCount} คน`],
            ["ทำทั้งหมด", `${totalAttempts} ครั้ง`],
            ["เฉลี่ยคะแนนดีที่สุด", `${avgBest}%`],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm backdrop-blur-md">
              <p className="text-xs text-slate-500">{label}</p>
              <p className="text-xl font-bold text-slate-900">{value}</p>
            </div>
          ))}
        </div>

        {students.length === 0 ? (
          <div className="rounded-3xl border border-white/80 bg-white/90 p-10 text-center shadow-sm backdrop-blur-md">
            <Users className="mx-auto mb-3 h-10 w-10 text-brand-400" />
            <p className="font-semibold text-slate-800">ยังไม่มีนักเรียนส่งคำตอบชุดนี้</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-3xl border border-white/80 bg-white/90 shadow-sm backdrop-blur-md">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-slate-500">
                  <th className="px-4 py-3 font-medium">นักเรียน</th>
                  <th className="px-4 py-3 font-medium">สถานะ</th>
                  <th className="px-4 py-3 font-medium">ดีที่สุด</th>
                  <th className="px-4 py-3 font-medium">ล่าสุด</th>
                  <th className="px-4 py-3 font-medium">จำนวนครั้ง</th>
                  <th className="px-4 py-3 font-medium">ส่งล่าสุด</th>
                </tr>
              </thead>
              <tbody>
                {students.map((r) => (
                  <tr key={r.user_id} className="border-b border-slate-50 last:border-0">
                    <td className="px-4 py-3">
                      <Link href={`/admin/students/${r.user_id}`} className="font-medium text-slate-900 hover:text-brand-700 hover:underline">
                        {r.name || "ไม่มีชื่อ"}
                      </Link>
                      {r.email && <p className="text-xs text-slate-500">{r.email}</p>}
                    </td>
                    <td className="px-4 py-3">
                      {r.passed ? (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">ผ่านแล้ว</span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">ยังไม่ผ่าน</span>
                      )}
                    </td>
                    <td className="px-4 py-3"><ScorePill {...r.best} /></td>
                    <td className="px-4 py-3"><ScorePill score={r.latest.score} total={r.latest.total} /></td>
                    <td className="px-4 py-3 text-slate-700">{r.attempts}</td>
                    <td className="px-4 py-3 text-slate-500">{thaiDateTime(r.latest.at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
