"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  X,
  Trash2,
  Pencil,
} from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { type LessonRow, type LessonUploadState } from "./types";
import { bytesPretty, formatClock } from "./helpers";
import { UploadButton } from "./UploadButton";

// ── Lesson item ──────────────────────────────────────────────────────────
export function LessonItem({
  lesson,
  state,
  busy,
  onPatch,
  onDelete,
  onUpload,
  onCancelUpload,
  onDeleteVideo,
}: {
  lesson: LessonRow;
  state?: LessonUploadState;
  busy: boolean;
  onPatch: (lessonId: string, patch: Partial<LessonRow>) => void;
  onDelete: (lesson: LessonRow) => void;
  onUpload: (lesson: LessonRow, file: File) => void;
  onCancelUpload: (lessonId: string) => void;
  onDeleteVideo: (lesson: LessonRow) => void;
}) {
  const [title, setTitle] = useState(lesson.title);
  const [desc, setDesc] = useState(lesson.description ?? "");
  const [editingDesc, setEditingDesc] = useState(false);
  // Sync editable buffers to server values on change (adjust-during-render).
  const [serverTitle, setServerTitle] = useState(lesson.title);
  if (lesson.title !== serverTitle) {
    setServerTitle(lesson.title);
    setTitle(lesson.title);
  }
  const [serverDesc, setServerDesc] = useState(lesson.description ?? "");
  if ((lesson.description ?? "") !== serverDesc) {
    setServerDesc(lesson.description ?? "");
    if (!editingDesc) setDesc(lesson.description ?? "");
  }

  const hasVideo = !!lesson.video_storage_key;

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15 }}
      className="px-4 sm:px-5 py-4"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700 text-sm font-bold flex-shrink-0 mt-0.5">
          {lesson.global_index}
        </div>

        <div className="flex-1 min-w-0">
          {/* Title (inline editable) */}
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              const t = title.trim();
              if (t && t !== lesson.title) onPatch(lesson.id, { title: t });
              else setTitle(lesson.title);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            }}
            className="w-full bg-transparent font-semibold text-slate-900 rounded-md px-2 py-1 -ml-2 hover:bg-slate-50 focus:bg-white border border-transparent hover:border-slate-200 focus:border-brand-300 focus:outline-none transition-colors"
            placeholder="ชื่อบทเรียน"
          />

          {/* Meta row */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 px-0.5 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {formatClock(lesson.duration_seconds)}
              {hasVideo && (
                <span className="text-slate-400">(จากคลิป)</span>
              )}
            </span>
            {hasVideo && lesson.video_size_bytes != null && (
              <span>{bytesPretty(lesson.video_size_bytes)}</span>
            )}
            {hasVideo && (
              <span className="flex items-center gap-1 text-emerald-600">
                <CheckCircle2 className="h-3 w-3" />
                มีวิดีโอ
              </span>
            )}
          </div>

          {/* Description (inline editable) */}
          <div className="mt-2">
            {editingDesc ? (
              <div className="space-y-2">
                <textarea
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  rows={2}
                  autoFocus
                  className="w-full text-sm text-slate-700 rounded-lg border border-brand-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-200 resize-y"
                  placeholder="คำอธิบายบทเรียน (ไม่บังคับ)"
                />
                <div className="flex gap-2">
                  <Button
                    onClick={() => {
                      onPatch(lesson.id, { description: desc });
                      setEditingDesc(false);
                    }}
                    disabled={busy}
                    className="bg-brand-700 hover:bg-brand-800 text-white h-7 px-3 text-xs"
                  >
                    บันทึก
                  </Button>
                  <Button
                    onClick={() => {
                      setDesc(lesson.description ?? "");
                      setEditingDesc(false);
                    }}
                    variant="outline"
                    className="border-slate-200 text-slate-600 h-7 px-3 text-xs"
                  >
                    ยกเลิก
                  </Button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setEditingDesc(true)}
                className="text-left text-sm text-slate-500 hover:text-brand-700 flex items-start gap-1.5 group"
              >
                <Pencil className="h-3 w-3 mt-0.5 flex-shrink-0 opacity-60 group-hover:opacity-100" />
                <span className={lesson.description ? "" : "italic"}>
                  {lesson.description || "เพิ่มคำอธิบาย..."}
                </span>
              </button>
            )}
          </div>

          {/* Upload progress */}
          {state?.phase === "uploading" && (
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
                <span>กำลังอัปโหลด...</span>
                <span className="font-medium tabular-nums">
                  {state.progress
                    ? `${state.progress.percent.toFixed(1)}% • ${bytesPretty(
                        state.progress.bytesUploaded
                      )} / ${bytesPretty(state.progress.totalBytes)}`
                    : "เริ่มต้น..."}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-brand-500 to-brand-700 transition-all"
                  style={{ width: `${state.progress?.percent ?? 0}%` }}
                />
              </div>
            </div>
          )}

          {state?.phase === "error" && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="h-3.5 w-3.5 mt-0.5" />
              <span>{state.error}</span>
            </div>
          )}
        </div>
      </div>

      {/* Action bar */}
      <div className="mt-3 flex flex-wrap items-center gap-2 pl-12">
        {state?.phase === "uploading" ? (
          <Button
            variant="outline"
            onClick={() => onCancelUpload(lesson.id)}
            className="border-red-200 text-red-700 hover:bg-red-50 h-8 px-3 text-xs"
          >
            <X className="h-3.5 w-3.5 mr-1" />
            ยกเลิก
          </Button>
        ) : (
          <>
            <UploadButton
              lesson={lesson}
              label={hasVideo ? "แทนที่วิดีโอ" : "อัปโหลดวิดีโอ"}
              onPick={onUpload}
              primary={!hasVideo}
            />
            {hasVideo && (
              <Button
                onClick={() => onDeleteVideo(lesson)}
                disabled={busy}
                variant="outline"
                className="border-red-200 text-red-700 hover:bg-red-50 h-8 px-2 text-xs"
                title="ลบเฉพาะวิดีโอ"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
            <div className="flex-1" />
            <Button
              onClick={() => onDelete(lesson)}
              disabled={busy}
              variant="outline"
              className="border-slate-200 text-slate-500 hover:bg-red-50 hover:text-red-700 hover:border-red-200 h-8 px-2 text-xs"
              title="ลบบทเรียนนี้"
            >
              <Trash2 className="h-3.5 w-3.5 mr-1" />
              ลบบทเรียน
            </Button>
          </>
        )}
      </div>
    </motion.div>
  );
}
