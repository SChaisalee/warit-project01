"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronRight,
  Loader2,
  Plus,
  Minus,
  Trash2,
  Upload,
  Video,
  X,
  Save,
  Eye,
  EyeOff,
  BarChart3,
  Wand2,
  PlayCircle,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChoiceBubble } from "@/components/exercises/ChoiceBubble";
import { apiFetch, ApiError, useCourse, thaiDateTime } from "@/lib/exercises-client";
import {
  applyAnswerKey,
  choiceLabel,
  DEFAULT_PASS_PERCENT,
  MAX_REWARD_COINS,
  passScore,
  DEFAULT_CHOICES,
  MAX_CHOICES,
  MAX_QUESTIONS,
  MIN_CHOICES,
  missingAnswers,
  parseAnswerKey,
  type ExerciseQuestion,
} from "@/lib/exercises";
import { supabase } from "@/lib/supabase";
import { uploadFileMultipart, type UploadHandle, type UploadProgress } from "@/lib/multipart-upload-client";

type SetRow = {
  id: string;
  course_id: number;
  title: string;
  book_ref: string | null;
  is_published: boolean;
  questions: ExerciseQuestion[];
  pass_percent: number;
  pass_coins: number;
  perfect_coins: number;
  video_storage_key: string | null;
  video_size_bytes: number | null;
  video_duration_seconds: number | null;
  video_uploaded_at: string | null;
  updated_at: string;
};

function bytesPretty(n: number | null | undefined): string {
  if (!n) return "";
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function clock(sec: number | null | undefined): string {
  if (!sec) return "";
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

const blank = (): ExerciseQuestion => ({ choices: DEFAULT_CHOICES, answer: null, explanation: "" });

export default function AdminExerciseEditorPage() {
  const { id, setId } = useParams<{ id: string; setId: string }>();
  const courseId = Number(id);
  const course = useCourse(courseId);

  const [set, setSet] = useState<SetRow | null | undefined>(undefined);
  const [title, setTitle] = useState("");
  const [bookRef, setBookRef] = useState("");
  // Kept as text while typing; clamped by the server on save.
  const [passPercent, setPassPercent] = useState("");
  const [passCoins, setPassCoins] = useState("");
  const [perfectCoins, setPerfectCoins] = useState("");
  const [questions, setQuestions] = useState<ExerciseQuestion[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [paste, setPaste] = useState("");
  const [pasteNote, setPasteNote] = useState<string | null>(null);

  const adopt = useCallback((row: SetRow) => {
    setSet(row);
    setTitle(row.title);
    setBookRef(row.book_ref ?? "");
    setPassPercent(String(row.pass_percent));
    setPassCoins(String(row.pass_coins));
    setPerfectCoins(String(row.perfect_coins));
    setQuestions(row.questions);
    setDirty(false);
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await apiFetch<{ set: SetRow }>(`/api/admin/exercises/${setId}`);
      adopt(r.set);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setSet(null);
      else setMessage({ kind: "error", text: "โหลดชุดนี้ไม่สำเร็จ" });
    }
  }, [setId, adopt]);

  useEffect(() => {
    let active = true;
    apiFetch<{ set: SetRow }>(`/api/admin/exercises/${setId}`)
      .then((r) => active && adopt(r.set))
      .catch((e) => {
        if (!active) return;
        if (e instanceof ApiError && e.status === 404) setSet(null);
        else setMessage({ kind: "error", text: "โหลดชุดนี้ไม่สำเร็จ" });
      });
    return () => {
      active = false;
    };
  }, [setId, adopt]);

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const edit = (fn: (qs: ExerciseQuestion[]) => ExerciseQuestion[]) => {
    setQuestions((qs) => fn(qs));
    setDirty(true);
    setMessage(null);
  };
  const editQ = (i: number, patch: Partial<ExerciseQuestion>) =>
    edit((qs) => qs.map((q, j) => (j === i ? { ...q, ...patch } : q)));

  const addQuestions = (n: number) =>
    edit((qs) => [...qs, ...Array.from({ length: Math.min(n, MAX_QUESTIONS - qs.length) }, blank)]);

  const applyPaste = () => {
    const key = parseAnswerKey(paste);
    if (key.size === 0) {
      setPasteNote("อ่านเฉลยไม่ออก ลองพิมพ์แบบ 1ข 2ง 3ก");
      return;
    }
    edit((qs) => applyAnswerKey(qs, key));
    setPasteNote(`ตั้งเฉลยแล้ว ${key.size} ข้อ`);
  };

  const save = async (publish?: boolean) => {
    if (!title.trim()) {
      setMessage({ kind: "error", text: "ตั้งชื่อชุดก่อน" });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const body: Record<string, unknown> = {
        title,
        book_ref: bookRef,
        questions,
        pass_percent: Number(passPercent) || DEFAULT_PASS_PERCENT,
        pass_coins: Number(passCoins) || 0,
        perfect_coins: Number(perfectCoins) || 0,
      };
      if (publish !== undefined) body.is_published = publish;
      const r = await apiFetch<{ set: SetRow }>(`/api/admin/exercises/${setId}`, "PUT", body);
      adopt(r.set);
      setMessage({
        kind: "ok",
        text:
          publish === true
            ? "เผยแพร่แล้ว นักเรียนเห็นชุดนี้แล้ว"
            : publish === false
              ? "ซ่อนจากนักเรียนแล้ว (กลับเป็นฉบับร่าง)"
              : "บันทึกแล้ว",
      });
    } catch (e) {
      if (e instanceof ApiError && e.code === "missing_answers") {
        const missing = (e.data.missing as number[]) ?? [];
        setMessage({
          kind: "error",
          text: `ยังไม่ได้ตั้งเฉลยข้อ ${missing.slice(0, 15).join(", ")}${missing.length > 15 ? " …" : ""} — ตั้งให้ครบก่อนเผยแพร่`,
        });
      } else if (e instanceof ApiError && e.code === "no_questions") {
        setMessage({ kind: "error", text: "ยังไม่มีข้อสอบ เพิ่มข้อก่อนเผยแพร่" });
      } else {
        setMessage({ kind: "error", text: "บันทึกไม่สำเร็จ ลองอีกครั้ง" });
      }
    } finally {
      setSaving(false);
    }
  };

  if (set === undefined || course === undefined) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
      </div>
    );
  }
  if (set === null || !course) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="mb-3 text-2xl font-bold text-night-ink">ไม่พบชุดแบบฝึกหัดนี้</h1>
        <Button
          render={<Link href={`/admin/courses/${courseId}/exercises`} />}
          nativeButton={false}
          className="bg-brand-700 text-white hover:bg-brand-800"
        >
          กลับไปรายการแบบฝึกหัด
        </Button>
      </div>
    );
  }

  const missing = missingAnswers(questions);
  const missingSet = new Set(missing);

  return (
    <div className="min-h-[calc(100vh-4rem)] pb-28">
      <div className="border-b border-white/10">
        <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6 lg:px-8">
          <nav className="flex items-center gap-1.5 text-sm text-night-muted">
            <Link href="/admin" className="transition-colors hover:text-night-ink">Admin</Link>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/admin/courses/${courseId}`} className="max-w-[16ch] truncate transition-colors hover:text-night-ink">
              {course.title}
            </Link>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/admin/courses/${courseId}/exercises`} className="transition-colors hover:text-night-ink">
              แบบฝึกหัด
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="max-w-[20ch] truncate font-medium text-night-ink">{set.title}</span>
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-night-ink">แก้ไขชุดแบบฝึกหัด</h1>
            {set.is_published ? (
              <Badge className="border-0 bg-emerald-100 text-emerald-800 hover:bg-emerald-100">เผยแพร่แล้ว</Badge>
            ) : (
              <Badge className="border-0 bg-slate-100 text-slate-600 hover:bg-slate-100">ฉบับร่าง</Badge>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              render={<Link href={`/learn/${courseId}/exercises/${set.id}`} target="_blank" />}
              nativeButton={false}
              className="border-0 bg-white/80 text-brand-800 hover:bg-white"
            >
              <PlayCircle className="mr-1.5 h-4 w-4" />
              ลองทำแบบนักเรียน
            </Button>
            <Button
              render={<Link href={`/admin/courses/${courseId}/exercises/${set.id}/scores`} />}
              nativeButton={false}
              className="border-0 bg-white/80 text-brand-800 hover:bg-white"
            >
              <BarChart3 className="mr-1.5 h-4 w-4" />
              คะแนน
            </Button>
          </div>
        </div>

        {/* Details */}
        <section className="rounded-3xl border border-white/80 bg-white/90 p-5 shadow-sm backdrop-blur-md">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="ex-title" className="mb-1 block text-sm font-semibold text-slate-700">ชื่อชุด</label>
              <input
                id="ex-title"
                value={title}
                maxLength={200}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setDirty(true);
                }}
                className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
              />
            </div>
            <div>
              <label htmlFor="ex-book" className="mb-1 block text-sm font-semibold text-slate-700">อ้างอิงหนังสือ</label>
              <input
                id="ex-book"
                value={bookRef}
                maxLength={200}
                placeholder="เล่ม 1 หน้า 42–43"
                onChange={(e) => {
                  setBookRef(e.target.value);
                  setDirty(true);
                }}
                className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
              />
            </div>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="mb-3 text-sm font-semibold text-slate-700">เกณฑ์ผ่านและเหรียญรางวัล</p>
            <div className="grid gap-4 sm:grid-cols-3">
              {(
                [
                  ["ex-pass", "ต้องได้อย่างน้อย", "%", passPercent, setPassPercent, 1, 100],
                  ["ex-pass-coins", "ผ่านได้", "เหรียญ", passCoins, setPassCoins, 0, MAX_REWARD_COINS],
                  ["ex-perfect-coins", "ได้คะแนนเต็มได้", "เหรียญ", perfectCoins, setPerfectCoins, 0, MAX_REWARD_COINS],
                ] as const
              ).map(([fieldId, label, unit, value, setValue, min, max]) => (
                <div key={fieldId}>
                  <label htmlFor={fieldId} className="mb-1 block text-sm text-slate-600">{label}</label>
                  <div className="flex items-center gap-2">
                    <input
                      id={fieldId}
                      type="number"
                      inputMode="numeric"
                      min={min}
                      max={max}
                      value={value}
                      onChange={(e) => {
                        setValue(e.target.value);
                        setDirty(true);
                      }}
                      className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
                    />
                    <span className="shrink-0 text-sm text-slate-500">{unit}</span>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {questions.length > 0 && Number(passPercent) > 0
                ? `ชุดนี้ ${questions.length} ข้อ ต้องถูกอย่างน้อย ${passScore(questions.length, Math.min(100, Number(passPercent)))} ข้อถึงผ่าน · `
                : ""}
              ยังไม่ผ่านจะเห็นแค่คะแนนรวมแล้วทำใหม่ได้ ผ่านแล้วจะเห็นเฉลยกับคลิปเฉลยและได้เหรียญ (ครั้งเดียว) ได้คะแนนเต็มจะได้เหรียญตามช่องคะแนนเต็มแทน
            </p>
          </div>

          <div className="mt-5 rounded-2xl bg-brand-50/70 p-4">
            <label htmlFor="ex-paste" className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-brand-900">
              <Wand2 className="h-4 w-4" />
              วางเฉลยทีเดียว (ไม่บังคับ)
            </label>
            <p className="mb-2 text-xs text-brand-800/80">
              พิมพ์หรือวางเลขข้อตามด้วยตัวเลือก เช่น <code className="rounded bg-white px-1">1ข 2ง 3ก</code> หรือ{" "}
              <code className="rounded bg-white px-1">1.ข, 2.ง</code> — ข้อที่ยังไม่มีจะถูกเพิ่มให้เอง
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <textarea
                id="ex-paste"
                value={paste}
                rows={2}
                onChange={(e) => {
                  setPaste(e.target.value);
                  setPasteNote(null);
                }}
                placeholder="1ข 2ง 3ก 4ค 5ข"
                className="min-h-10 flex-1 rounded-xl border border-brand-200 bg-white px-3 py-2 text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
              />
              <Button onClick={applyPaste} className="h-10 self-start bg-brand-700 text-white hover:bg-brand-800">
                ใช้เฉลยนี้
              </Button>
            </div>
            {pasteNote && <p className="mt-1.5 text-sm text-brand-800">{pasteNote}</p>}
          </div>
        </section>

        {/* Questions */}
        <section className="rounded-3xl border border-white/80 bg-white/90 p-5 shadow-sm backdrop-blur-md">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900">
              ข้อสอบ <span className="font-normal text-slate-500">· {questions.length} ข้อ</span>
            </h2>
            {missing.length > 0 && questions.length > 0 && (
              <span className="inline-flex items-center gap-1 text-sm text-amber-700">
                <AlertTriangle className="h-4 w-4" /> ยังไม่ตั้งเฉลย {missing.length} ข้อ
              </span>
            )}
          </div>

          {questions.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              ยังไม่มีข้อ — กด &ldquo;เพิ่มข้อ&rdquo; ด้านล่าง หรือวางเฉลยด้านบน
            </p>
          ) : (
            <ol className="divide-y divide-slate-100">
              {questions.map((q, i) => (
                <li key={i} className={`py-3 ${missingSet.has(i + 1) ? "bg-amber-50/60 -mx-2 px-2 rounded-xl" : ""}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="w-12 shrink-0 font-bold text-slate-800">ข้อ {i + 1}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from({ length: q.choices }, (_, c) => (
                        <ChoiceBubble
                          key={c}
                          index={c}
                          size="sm"
                          label={`เฉลยข้อ ${i + 1} ตัวเลือก ${choiceLabel(c)}`}
                          state={q.answer === c ? "picked" : "idle"}
                          onClick={() => editQ(i, { answer: q.answer === c ? null : c })}
                        />
                      ))}
                    </div>
                    <span className="flex-1" />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`ลดตัวเลือกข้อ ${i + 1}`}
                        disabled={q.choices <= MIN_CHOICES}
                        onClick={() =>
                          editQ(i, {
                            choices: q.choices - 1,
                            answer: q.answer !== null && q.answer >= q.choices - 1 ? null : q.answer,
                          })
                        }
                        className="flex h-8 items-center gap-0.5 rounded-lg border border-slate-200 px-2 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" /> ตัวเลือก
                      </button>
                      <button
                        type="button"
                        aria-label={`เพิ่มตัวเลือกข้อ ${i + 1}`}
                        disabled={q.choices >= MAX_CHOICES}
                        onClick={() => editQ(i, { choices: q.choices + 1 })}
                        className="flex h-8 items-center gap-0.5 rounded-lg border border-slate-200 px-2 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" /> ตัวเลือก
                      </button>
                      <button
                        type="button"
                        aria-label={`ลบข้อ ${i + 1}`}
                        onClick={() => {
                          if (q.explanation && !window.confirm(`ลบข้อ ${i + 1} พร้อมคำอธิบายใช่หรือไม่?`)) return;
                          edit((qs) => qs.filter((_, j) => j !== i));
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <textarea
                    value={q.explanation}
                    onChange={(e) => editQ(i, { explanation: e.target.value })}
                    placeholder="คำอธิบายเฉลยข้อนี้ (ไม่บังคับ)"
                    rows={q.explanation ? Math.min(6, q.explanation.split("\n").length + 1) : 1}
                    className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
                  />
                </li>
              ))}
            </ol>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => addQuestions(1)} disabled={questions.length >= MAX_QUESTIONS} className="border-0 bg-slate-100 text-slate-700 hover:bg-slate-200">
              <Plus className="mr-1 h-4 w-4" /> เพิ่มข้อ
            </Button>
            <Button onClick={() => addQuestions(10)} disabled={questions.length >= MAX_QUESTIONS} className="border-0 bg-slate-100 text-slate-700 hover:bg-slate-200">
              <Plus className="mr-1 h-4 w-4" /> เพิ่ม 10 ข้อ
            </Button>
          </div>
        </section>

        <ClipSection set={set} onChanged={load} />
      </div>

      {/* Sticky save bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0b0d13]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <p
            role="status"
            className={`min-w-0 flex-1 text-sm ${
              message?.kind === "error" ? "text-red-300" : message ? "text-brand-300" : "text-night-muted"
            }`}
          >
            {message?.text ?? (dirty ? "มีการแก้ไขที่ยังไม่บันทึก" : `บันทึกล่าสุด ${thaiDateTime(set.updated_at)}`)}
          </p>
          <Button onClick={() => void save()} disabled={saving} className="border-0 bg-white/90 text-slate-800 hover:bg-white">
            {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
            บันทึก
          </Button>
          {set.is_published ? (
            <Button onClick={() => void save(false)} disabled={saving} className="border-0 bg-slate-700 text-white hover:bg-slate-600">
              <EyeOff className="mr-1.5 h-4 w-4" /> ซ่อนจากนักเรียน
            </Button>
          ) : (
            <Button onClick={() => void save(true)} disabled={saving} className="bg-gold-300 font-bold text-gold-900 hover:bg-gold-200">
              <Eye className="mr-1.5 h-4 w-4" /> บันทึกและเผยแพร่
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Answer clip ──────────────────────────────────────────────────────────
function ClipSection({ set, onChanged }: { set: SetRow; onChanged: () => Promise<void> }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [handle, setHandle] = useState<UploadHandle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const start = async (file: File) => {
    setError(null);
    setPreviewUrl(null);
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) return setError("ไม่มี session ลองเข้าสู่ระบบใหม่");
    const h = uploadFileMultipart({
      file,
      exerciseSetId: set.id,
      accessToken: session.access_token,
      onProgress: setProgress,
    });
    setHandle(h);
    setProgress({ bytesUploaded: 0, totalBytes: file.size, percent: 0 });
    try {
      await h.promise;
      await onChanged();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setError(msg === "aborted" ? "ยกเลิกการอัปโหลดแล้ว" : "อัปโหลดไม่สำเร็จ ลองอีกครั้ง");
    } finally {
      setHandle(null);
      setProgress(null);
    }
  };

  const remove = async () => {
    if (!window.confirm("ลบคลิปเฉลยของชุดนี้ใช่หรือไม่? ไฟล์จะถูกลบถาวร")) return;
    setBusy(true);
    try {
      await apiFetch(`/api/admin/exercises/${set.id}/video`, "DELETE");
      setPreviewUrl(null);
      await onChanged();
    } catch {
      setError("ลบคลิปไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  const preview = async () => {
    try {
      const r = await apiFetch<{ url: string }>(`/api/exercises/set/${set.id}/video`);
      setPreviewUrl(r.url);
    } catch {
      setError("เปิดคลิปไม่สำเร็จ");
    }
  };

  return (
    <section className="rounded-3xl border border-white/80 bg-white/90 p-5 shadow-sm backdrop-blur-md">
      <h2 className="text-lg font-bold text-slate-900">คลิปเฉลย</h2>
      <p className="mb-3 text-sm text-slate-500">นักเรียนดูได้หลังส่งคำตอบแล้วเท่านั้น · ชุดละ 1 คลิป อัปโหลดใหม่จะแทนที่คลิปเดิม</p>

      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,video/quicktime,video/x-matroska,video/webm"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void start(f);
          e.target.value = "";
        }}
      />

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-slate-300 p-4">
        <Video className="h-6 w-6 shrink-0 text-slate-400" />
        <div className="min-w-0 flex-1 text-sm">
          {progress ? (
            <>
              <p className="font-medium text-slate-800">กำลังอัปโหลด… {progress.percent}%</p>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${progress.percent}%` }} />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {bytesPretty(progress.bytesUploaded)} / {bytesPretty(progress.totalBytes)} · อย่าปิดหน้านี้จนกว่าจะเสร็จ
              </p>
            </>
          ) : set.video_storage_key ? (
            <p className="flex flex-wrap items-center gap-x-2 text-slate-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              มีคลิปเฉลยแล้ว
              <span className="text-slate-500">
                {[clock(set.video_duration_seconds), bytesPretty(set.video_size_bytes), set.video_uploaded_at && thaiDateTime(set.video_uploaded_at)]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </p>
          ) : (
            <p className="text-slate-500">ยังไม่มีคลิป</p>
          )}
        </div>
        {progress ? (
          <Button onClick={() => handle?.cancel()} className="border-0 bg-slate-100 text-slate-700 hover:bg-slate-200">
            <X className="mr-1 h-4 w-4" /> ยกเลิก
          </Button>
        ) : (
          <div className="flex gap-2">
            {set.video_storage_key && (
              <>
                <Button onClick={() => void preview()} className="border-0 bg-slate-100 text-slate-700 hover:bg-slate-200">
                  <PlayCircle className="mr-1 h-4 w-4" /> ดูคลิป
                </Button>
                <Button onClick={() => void remove()} disabled={busy} aria-label="ลบคลิปเฉลย" className="border-0 bg-red-50 text-red-700 hover:bg-red-100">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </>
            )}
            <Button onClick={() => inputRef.current?.click()} className="bg-violet-600 text-white hover:bg-violet-700">
              <Upload className="mr-1.5 h-4 w-4" />
              {set.video_storage_key ? "อัปโหลดใหม่" : "อัปโหลดคลิป"}
            </Button>
          </div>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {previewUrl && (
        <video src={previewUrl} controls className="mt-3 aspect-video w-full rounded-2xl bg-black" />
      )}
    </section>
  );
}
