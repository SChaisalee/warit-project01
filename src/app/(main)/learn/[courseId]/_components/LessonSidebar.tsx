import { motion } from "motion/react";
import { Award, BookOpen, CheckCircle2, Circle, Clock, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Chapter, Lesson } from "@/lib/lessons";

// The lesson view's side list: progress summary, then every chapter's lessons.
export function LessonSidebar({
  chapters,
  lessons,
  activeLessonIdx,
  completed,
  totalMinutes,
  onSelect,
}: {
  chapters: Chapter[];
  lessons: Lesson[];
  activeLessonIdx: number;
  completed: Record<string, true>;
  totalMinutes: number;
  onSelect: (lessonIdx: number) => void;
}) {
  const completedCount = Object.keys(completed).length;
  const progress = lessons.length > 0 ? Math.round((completedCount / lessons.length) * 100) : 0;
  const isLessonComplete = (lesson: Lesson) => !!completed[lesson.id];
  return (
    <aside className="lg:col-span-1">
      <div className="lg:sticky lg:top-24 bg-white/90 backdrop-blur-md rounded-3xl border border-white/80 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-bold text-slate-900">
              เนื้อหาคอร์ส
            </h2>
            <Badge className="bg-white/70 text-brand-800 border border-white/80 backdrop-blur-md hover:bg-white/70">
              {completedCount}/{lessons.length}
            </Badge>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500 mb-3">
            <span className="flex items-center gap-1">
              <BookOpen className="h-3.5 w-3.5" />
              {lessons.length} บทเรียน
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {Math.floor(totalMinutes / 60)} ชม. {totalMinutes % 60} นาที
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-brand-500 to-brand-700"
              initial={false}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.4 }}
            />
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            เรียนไปแล้ว {progress}%
          </div>
        </div>

        <div className="max-h-[60vh] overflow-y-auto">
          {chapters.map((chapter) => (
            <div key={chapter.id} className="border-b border-slate-100 last:border-0">
              <div className="px-5 py-3 bg-slate-50/60">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  บทที่ {chapter.index}
                </div>
                <div className="text-sm font-medium text-slate-800">
                  {chapter.title}
                </div>
              </div>
              <ul>
                {chapter.lessons.map((lesson) => {
                  const idx = lessons.findIndex((l) => l.id === lesson.id);
                  const active = idx === activeLessonIdx;
                  const done = isLessonComplete(lesson);
                  return (
                    <li key={lesson.id}>
                      <button
                        onClick={() => onSelect(idx)}
                        className={`w-full text-left px-5 py-3 flex items-center gap-3 hover:bg-brand-50/60 transition-colors ${
                          active ? "bg-brand-50 border-l-2 border-brand-600" : ""
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                        ) : active ? (
                          <Play
                            className="h-4 w-4 text-brand-700 flex-shrink-0"
                            fill="currentColor"
                          />
                        ) : (
                          <Circle className="h-4 w-4 text-slate-300 flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <div
                            className={`text-sm line-clamp-1 ${
                              active
                                ? "font-semibold text-brand-700"
                                : "text-slate-700"
                            }`}
                          >
                            {lesson.index}. {lesson.title}
                          </div>
                          <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <Clock className="h-3 w-3" />
                            {lesson.duration}
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* Footer card: completion CTA */}
        {progress === 100 && (
          <div className="p-5 border-t border-slate-100 bg-emerald-50/50">
            <div className="flex items-start gap-3">
              <Award className="h-5 w-5 text-emerald-600 mt-0.5" />
              <div className="text-sm">
                <div className="font-semibold text-slate-900 mb-1">
                  เรียนจบทุกบทแล้ว!
                </div>
                <p className="text-slate-600 text-xs leading-relaxed">
                  ย้อนดูบทที่ยังไม่มั่นใจได้ตลอด หรือไปต่อคอร์สถัดไปได้เลย
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
