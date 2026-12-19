"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Lock, Loader2, PlayCircle, RotateCw, Send, Target, Trophy, Video } from "lucide-react";
import { CoinIcon, formatCoins } from "@/components/coins/Coin";
import { Button } from "@/components/ui/button";
import { ChoiceBubble, type BubbleState } from "@/components/exercises/ChoiceBubble";
import { BackToMap, GateCard, Spinner, useLoginGate } from "@/components/exercises/ExerciseGate";
import { apiFetch, ApiError, thaiDateTime } from "@/lib/exercises-client";
import { choiceLabel, passScore, percent, type GradedQuestion } from "@/lib/exercises";

type SheetSet = {
  id: string;
  course_id: number;
  title: string;
  book_ref: string | null;
  is_published: boolean;
  questions: { choices: number }[];
  has_video: boolean;
  pass_percent: number;
  pass_coins: number;
  perfect_coins: number;
};

type Attempt = { score: number; total: number; submitted_at: string };

type Result = { score: number; total: number; graded: GradedQuestion[]; submitted_at: string };

type SetResponse = {
  set: SheetSet;
  attempts: number;
  best: { score: number; total: number } | null;
  passed: boolean;
  can_retake: boolean;
  last_attempt: Attempt | null;
  result: Result | null;
  coins_earned: number;
};

type SubmitResponse =
  | { passed: true; result: Result; coins_awarded: number; can_retake: boolean }
  | { passed: false; attempt: Attempt };

const draftKey = (userId: string, setId: string) => `exercise-draft:${userId}:${setId}`;

function readDraft(key: string, questions: { choices: number }[]): (number | null)[] {
  const blank = questions.map(() => null);
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!Array.isArray(raw) || raw.length !== questions.length) return blank;
    return raw.map((a, i) =>
      typeof a === "number" && Number.isInteger(a) && a >= 0 && a < questions[i].choices ? a : null
    );
  } catch {
    return blank;
  }
}

export default function ExerciseSheetPage() {
  const { courseId: rawCourse, setId } = useParams<{ courseId: string; setId: string }>();
  const courseId = Number(rawCourse);
  const { user, ready } = useLoginGate(`/learn/${courseId}/exercises/${setId}`);

  const [data, setData] = useState<SetResponse | undefined>(undefined);
  const [denied, setDenied] = useState<"locked" | "missing" | "error" | null>(null);
  // result = passed (key shown); failed = score only, retake.
  const [mode, setMode] = useState<"answer" | "result" | "failed">("answer");
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showUnanswered, setShowUnanswered] = useState(false);
  const [onlyWrong, setOnlyWrong] = useState(false);
  const rowRefs = useRef<(HTMLLIElement | null)[]>([]);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready || !user) return;
    let active = true;
    apiFetch<SetResponse>(`/api/exercises/set/${setId}`)
      .then((r) => {
        if (!active) return;
        setData(r);
        setAnswers(readDraft(draftKey(user.id, setId), r.set.questions));
        setMode(r.result ? "result" : r.last_attempt ? "failed" : "answer");
      })
      .catch((e) => {
        if (!active) return;
        if (e instanceof ApiError && e.status === 403) setDenied("locked");
        else if (e instanceof ApiError && e.status === 404) setDenied("missing");
        else setDenied("error");
      });
    return () => {
      active = false;
    };
  }, [ready, user, setId]);

  const pick = useCallback(
    (qi: number, ci: number) => {
      setAnswers((prev) => {
        const next = [...prev];
        next[qi] = next[qi] === ci ? null : ci;
        if (user) {
          try {
            localStorage.setItem(draftKey(user.id, setId), JSON.stringify(next));
          } catch {
            // storage full or blocked: the sheet still works, just isn't saved
          }
        }
        return next;
      });
      setSubmitError(null);
    },
    [user, setId]
  );

  if (denied === "locked") {
    return <GateCard locked courseId={courseId} title="ยังเปิดแบบฝึกหัดไม่ได้" message="แบบฝึกหัดเปิดให้นักเรียนที่มีคอร์สนี้ เมื่อคอร์สเปิดเรียนแล้ว" />;
  }
  if (denied === "missing") {
    return <GateCard courseId={courseId} title="ไม่พบแบบฝึกหัดชุดนี้" message="ชุดนี้อาจถูกซ่อนหรือลบไปแล้ว" />;
  }
  if (denied === "error") {
    return <GateCard courseId={courseId} title="โหลดแบบฝึกหัดไม่สำเร็จ" message="ลองรีเฟรชหน้านี้อีกครั้ง" />;
  }
  if (!ready || !data || !user) return <Spinner />;

  const { set } = data;
  const answeredCount = answers.filter((a) => a !== null).length;
  const total = set.questions.length;

  const submit = async () => {
    const firstMissing = answers.findIndex((a) => a === null);
    if (firstMissing >= 0) {
      setShowUnanswered(true);
      setSubmitError(`ยังไม่ได้ตอบ ${total - answeredCount} ข้อ — ตอบให้ครบทุกข้อก่อนส่ง`);
      rowRefs.current[firstMissing]?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const r = await apiFetch<SubmitResponse>(`/api/exercises/set/${setId}/submit`, "POST", { answers });
      try {
        localStorage.removeItem(draftKey(user.id, setId));
      } catch {}
      const sent = r.passed ? r.result : r.attempt;
      setData((d) => {
        if (!d) return d;
        const next = {
          ...d,
          attempts: d.attempts + 1,
          best: !d.best || sent.score > d.best.score ? { score: sent.score, total: sent.total } : d.best,
        };
        return r.passed
          ? {
              ...next,
              passed: true,
              can_retake: r.can_retake,
              result: r.result,
              last_attempt: null,
              coins_earned: d.coins_earned + r.coins_awarded,
            }
          : { ...next, last_attempt: r.attempt };
      });
      setMode(r.passed ? "result" : "failed");
      setOnlyWrong(false);
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) {
      setSubmitError(
        e instanceof ApiError && e.code === "set_incomplete"
          ? "ชุดนี้ยังตั้งเฉลยไม่ครบ (ฉบับร่าง)"
          : e instanceof ApiError && e.code === "rate_limited"
            ? "ส่งถี่เกินไป รอสักครู่แล้วลองใหม่"
            : e instanceof ApiError && e.code === "already_passed"
              ? "ชุดนี้ผ่านแล้ว รีเฟรชหน้าเพื่อดูเฉลย"
              : "ส่งไม่สำเร็จ ลองอีกครั้ง"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const retake = () => {
    setAnswers(set.questions.map(() => null));
    try {
      localStorage.removeItem(draftKey(user.id, setId));
    } catch {}
    setShowUnanswered(false);
    setSubmitError(null);
    setMode("answer");
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const result = mode === "result" ? data.result : null;

  return (
    <div ref={topRef} className="mx-auto max-w-3xl scroll-mt-20 px-4 pb-32 pt-8 sm:px-6">
      <BackToMap href={`/learn/${courseId}/exercises`} label="แบบฝึกหัดทั้งหมด" />

      <div className="mb-4">
        <h1 className="text-2xl font-bold text-night-ink sm:text-3xl">{set.title}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-night-body">
          {set.book_ref && (
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 text-night-accent" /> {set.book_ref}
            </span>
          )}
          <span>{total} ข้อ</span>
          {data.passed ? (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
              <Trophy className="h-4 w-4" /> ผ่านแล้ว
            </span>
          ) : data.best && (
            <span className="inline-flex items-center gap-1 text-night-muted">
              <Trophy className="h-4 w-4" /> ดีที่สุด {data.best.score}/{data.best.total} · ทำแล้ว {data.attempts} ครั้ง
            </span>
          )}
        </p>
        {!data.passed && (
          <PassInfo set={set} total={total} />
        )}
        {!set.is_published && (
          <p className="mt-2 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
            ฉบับร่าง — นักเรียนยังไม่เห็นชุดนี้
          </p>
        )}
      </div>

      {result && (
        <ScoreCard
          result={result}
          coins={data.coins_earned}
          onRetake={data.can_retake ? retake : null}
          backHref={`/learn/${courseId}/exercises`}
        />
      )}

      {result && set.has_video && <AnswerClip setId={set.id} />}

      {mode === "failed" && data.last_attempt && (
        <FailCard
          attempt={data.last_attempt}
          passPercent={set.pass_percent}
          hasVideo={set.has_video}
          onRetake={retake}
          backHref={`/learn/${courseId}/exercises`}
        />
      )}

      {mode !== "failed" && (
      <section className="rounded-3xl border border-white/80 bg-white/90 p-4 shadow-sm backdrop-blur-md sm:p-6">
        {result ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900">เฉลยรายข้อ</h2>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={onlyWrong}
                onChange={(e) => setOnlyWrong(e.target.checked)}
                className="h-4 w-4 accent-brand-600"
              />
              แสดงเฉพาะข้อที่ผิด
            </label>
          </div>
        ) : (
          <p className="mb-3 text-sm text-slate-500">
            แตะตัวเลือกเพื่อระบายคำตอบ แตะซ้ำเพื่อยกเลิก · คำตอบถูกบันทึกในเครื่องนี้อัตโนมัติ
          </p>
        )}

        <ol className="divide-y divide-slate-100">
          {set.questions.map((q, i) => {
            const g = result?.graded[i];
            if (result && onlyWrong && g?.correct) return null;
            const unanswered = !result && showUnanswered && answers[i] === null;
            return (
              <li
                key={i}
                ref={(el) => {
                  rowRefs.current[i] = el;
                }}
                className={`scroll-mt-24 py-3 ${unanswered ? "-mx-2 rounded-xl bg-red-50 px-2" : ""}`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`w-10 shrink-0 text-right font-bold ${
                      g ? (g.correct ? "text-emerald-700" : "text-red-600") : "text-slate-800"
                    }`}
                  >
                    {i + 1}.
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {Array.from({ length: q.choices }, (_, c) => {
                      let state: BubbleState = "idle";
                      if (g) {
                        if (c === g.chosen) state = g.correct ? "correct" : "wrong";
                        else if (c === g.answer) state = "key";
                      } else if (answers[i] === c) {
                        state = "picked";
                      }
                      return (
                        <ChoiceBubble
                          key={c}
                          index={c}
                          state={state}
                          label={`ข้อ ${i + 1} ตัวเลือก ${choiceLabel(c)}`}
                          onClick={g ? undefined : () => pick(i, c)}
                        />
                      );
                    })}
                  </div>
                </div>
                {g && (
                  <div className="ml-[3.25rem] mt-2 text-sm">
                    <p className={g.correct ? "font-semibold text-emerald-700" : "font-semibold text-red-600"}>
                      {g.correct
                        ? "ถูกต้อง"
                        : `ตอบ ${choiceLabel(g.chosen)} · เฉลย ${choiceLabel(g.answer)}`}
                    </p>
                    {g.explanation && (
                      <p className="mt-1 whitespace-pre-line rounded-xl bg-slate-50 px-3 py-2 text-slate-700">{g.explanation}</p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        {result && onlyWrong && result.score === result.total && (
          <p className="py-6 text-center text-sm text-emerald-700">ไม่มีข้อที่ผิดเลย เยี่ยมมาก</p>
        )}
      </section>
      )}

      {/* Bottom bar: progress + submit (answer mode) */}
      {mode === "answer" && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0b0d13]/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3 sm:px-6">
            <div className="min-w-0 flex-1">
              <p className={`text-sm ${submitError ? "text-red-300" : "text-night-body"}`} role="status">
                {submitError ?? `ตอบแล้ว ${answeredCount}/${total} ข้อ`}
              </p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-brand-400 transition-all"
                  style={{ width: `${total ? (answeredCount / total) * 100 : 0}%` }}
                />
              </div>
            </div>
            {data.last_attempt && (
              <Button onClick={() => setMode("failed")} className="border-0 bg-white/15 text-night-ink hover:bg-white/25">
                ดูผลครั้งก่อน
              </Button>
            )}
            <Button
              onClick={() => void submit()}
              disabled={submitting}
              className="h-10 bg-gold-300 px-5 font-bold text-gold-900 shadow-[0_2px_0_#7a5a12] hover:bg-gold-200"
            >
              {submitting ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Send className="mr-1.5 h-4 w-4" />}
              ส่งคำตอบ
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function PassInfo({ set, total }: { set: SheetSet; total: number }) {
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm text-night-body">
      <span className="inline-flex items-center gap-1.5">
        <Target className="h-4 w-4 text-night-accent" />
        ต้องได้อย่างน้อย {set.pass_percent}% ({passScore(total, set.pass_percent)}/{total} ข้อ) ถึงผ่าน
      </span>
      {set.pass_coins > 0 && (
        <span className="inline-flex items-center gap-1.5">
          <CoinIcon className="h-4 w-4" /> ผ่านได้ {formatCoins(set.pass_coins)} เหรียญ
        </span>
      )}
      {set.perfect_coins > set.pass_coins && (
        <span className="inline-flex items-center gap-1.5">
          <CoinIcon className="h-4 w-4" /> เต็มได้ {formatCoins(set.perfect_coins)} เหรียญ
        </span>
      )}
    </p>
  );
}

function BackButton({ href }: { href: string }) {
  return (
    <Button
      variant="outline"
      nativeButton={false}
      render={<Link href={href} />}
      className="flex-1 border-slate-300 bg-white text-slate-700 hover:bg-slate-50 sm:flex-none"
    >
      <ArrowLeft className="mr-1.5 h-4 w-4" /> แบบฝึกหัดทั้งหมด
    </Button>
  );
}

// Passed: the score, the coins it earned, then the key below.
function ScoreCard({
  result,
  coins,
  onRetake,
  backHref,
}: {
  result: Result;
  coins: number;
  onRetake: (() => void) | null;
  backHref: string;
}) {
  const p = percent(result.score, result.total);
  const perfect = result.score === result.total;
  return (
    <section className="mb-4 rounded-3xl border border-white/80 bg-emerald-50 p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full bg-white shadow-sm">
          <span className="text-2xl font-bold leading-none text-emerald-800">{p}%</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-2xl font-bold text-emerald-800">
            {perfect ? "คะแนนเต็ม!" : "ผ่านแล้ว!"} ได้ {result.score} จาก {result.total}
          </p>
          <p className="text-sm text-emerald-800">
            {perfect ? "เยี่ยมมาก ถูกทุกข้อ" : "เฉลยและคลิปเฉลยเปิดแล้ว ทบทวนข้อที่ผิดได้เลย"}
          </p>
          {coins > 0 && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-gold-100 px-3 py-1 text-sm font-bold text-gold-900">
              <CoinIcon className="h-4 w-4" /> ได้รับ {formatCoins(coins)} เหรียญ
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">ส่งเมื่อ {thaiDateTime(result.submitted_at)}</p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-col sm:items-stretch">
          {onRetake && (
            <Button onClick={onRetake} className="flex-1 bg-brand-700 text-white hover:bg-brand-800 sm:flex-none">
              <RotateCw className="mr-1.5 h-4 w-4" /> ทำใหม่ (แอดมิน)
            </Button>
          )}
          <BackButton href={backHref} />
        </div>
      </div>
    </section>
  );
}

// Not passed: the total only — no per-question marks, no key, no clip.
function FailCard({
  attempt,
  passPercent,
  hasVideo,
  onRetake,
  backHref,
}: {
  attempt: Attempt;
  passPercent: number;
  hasVideo: boolean;
  onRetake: () => void;
  backHref: string;
}) {
  const p = percent(attempt.score, attempt.total);
  const need = passScore(attempt.total, passPercent);
  return (
    <section className="mb-4 rounded-3xl border border-white/80 bg-amber-50 p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full bg-white shadow-sm">
          <span className="text-2xl font-bold leading-none text-amber-800">{p}%</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-2xl font-bold text-amber-900">
            ได้ {attempt.score} จาก {attempt.total} คะแนน
          </p>
          <p className="text-sm text-amber-900">
            ยังไม่ผ่าน ต้องได้อย่างน้อย {need} ข้อ ({passPercent}%) อีก {Math.max(0, need - attempt.score)} ข้อ
          </p>
          <p className="mt-1 text-xs text-slate-500">ส่งเมื่อ {thaiDateTime(attempt.submitted_at)}</p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-col sm:items-stretch">
          <Button onClick={onRetake} className="flex-1 bg-brand-700 text-white hover:bg-brand-800 sm:flex-none">
            <RotateCw className="mr-1.5 h-4 w-4" /> ทำใหม่อีกครั้ง
          </Button>
          <BackButton href={backHref} />
        </div>
      </div>
      <p className="mt-4 flex items-start gap-2 rounded-2xl bg-white/70 px-4 py-3 text-sm text-slate-600">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        <span>
          เฉลยรายข้อ{hasVideo ? "และคลิปเฉลย" : ""}จะเปิดให้ดูเมื่อทำผ่าน ทบทวนบทเรียนในหนังสือแล้วลองทำใหม่ได้ไม่จำกัดครั้ง
        </span>
      </p>
    </section>
  );
}

function AnswerClip({ setId }: { setId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await apiFetch<{ url: string }>(`/api/exercises/set/${setId}/video`);
      setUrl(r.url);
    } catch {
      setError("เปิดคลิปไม่สำเร็จ ลองอีกครั้ง");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mb-4 rounded-3xl border border-white/80 bg-white/90 p-4 shadow-sm backdrop-blur-md sm:p-5">
      {url ? (
        <video
          src={url}
          controls
          autoPlay
          playsInline
          controlsList="nodownload"
          onContextMenu={(e) => e.preventDefault()}
          className="aspect-video w-full rounded-2xl bg-black"
        />
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
            <Video className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-slate-900">คลิปเฉลย</p>
            <p className="text-sm text-slate-500">ครูอธิบายเฉลยชุดนี้ทีละข้อ</p>
          </div>
          <Button onClick={() => void open()} disabled={loading} className="bg-violet-600 text-white hover:bg-violet-700">
            {loading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <PlayCircle className="mr-1.5 h-4 w-4" />}
            ดูคลิปเฉลย
          </Button>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </section>
  );
}
