"use client";

import { useState } from "react";
import { Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type ChapterRow, type LessonRow, type LessonUploadState } from "./types";
import { LessonItem } from "./LessonItem";

// ── Chapter card ───────────────────────────────────────────────────────────
export function ChapterCard({
  chapter,
  lessons,
  uploads,
  busy,
  onRename,
  onDelete,
  onAddLesson,
  onPatchLesson,
  onDeleteLesson,
  onUpload,
  onCancelUpload,
  onDeleteVideo,
}: {
  chapter: ChapterRow;
  lessons: LessonRow[];
  uploads: Record<string, LessonUploadState>;
  busy: boolean;
  onRename: (id: string, title: string) => void;
  onDelete: (chapter: ChapterRow) => void;
  onAddLesson: (chapterId: string) => void;
  onPatchLesson: (lessonId: string, patch: Partial<LessonRow>) => void;
  onDeleteLesson: (lesson: LessonRow) => void;
  onUpload: (lesson: LessonRow, file: File) => void;
  onCancelUpload: (lessonId: string) => void;
  onDeleteVideo: (lesson: LessonRow) => void;
}) {
  const [title, setTitle] = useState(chapter.title);
  // Reset the editable buffer when the server value changes (React-recommended
  // "adjust state during render" pattern — no effect needed).
  const [serverTitle, setServerTitle] = useState(chapter.title);
  if (chapter.title !== serverTitle) {
    setServerTitle(chapter.title);
    setTitle(chapter.title);
  }

  return (
    <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-white/80 shadow-sm overflow-hidden">
      <div className="flex items-center gap-2 px-4 sm:px-5 py-3 bg-slate-50/70 border-b border-slate-100">
        <span className="flex-shrink-0 text-xs font-bold uppercase tracking-wider text-brand-700">
          บทที่ {chapter.chapter_index + 1}
        </span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => {
            const t = title.trim();
            if (t && t !== chapter.title) onRename(chapter.id, t);
            else setTitle(chapter.title);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
          className="flex-1 min-w-0 bg-transparent font-semibold text-slate-900 rounded-md px-2 py-1 hover:bg-white focus:bg-white border border-transparent hover:border-slate-200 focus:border-brand-300 focus:outline-none transition-colors"
          placeholder="ชื่อบท"
        />
        <Button
          onClick={() => onDelete(chapter)}
          disabled={busy}
          variant="outline"
          className="flex-shrink-0 border-red-200 text-red-700 hover:bg-red-50 h-8 px-2"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <div className="divide-y divide-slate-100">
        {lessons.length === 0 ? (
          <div className="px-5 py-6 text-center text-sm text-slate-400">
            ยังไม่มีบทเรียนในบทนี้
          </div>
        ) : (
          lessons.map((lesson) => (
            <LessonItem
              key={lesson.id}
              lesson={lesson}
              state={uploads[lesson.id]}
              busy={busy}
              onPatch={onPatchLesson}
              onDelete={onDeleteLesson}
              onUpload={onUpload}
              onCancelUpload={onCancelUpload}
              onDeleteVideo={onDeleteVideo}
            />
          ))
        )}
      </div>

      <div className="px-4 sm:px-5 py-3 border-t border-slate-100 bg-white">
        <Button
          onClick={() => onAddLesson(chapter.id)}
          disabled={busy}
          variant="outline"
          className="border-brand-200 text-brand-700 hover:bg-brand-50 h-9"
        >
          <Plus className="h-4 w-4 mr-1.5" />
          เพิ่มบทเรียน
        </Button>
      </div>
    </div>
  );
}
