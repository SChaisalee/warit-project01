import { Clock, Loader2, Play, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LessonVideo } from "@/components/course/LessonVideo";
import { supabase } from "@/lib/supabase";
import type { Lesson } from "@/lib/lessons";

// The lesson's video: the uploaded R2 file (loading / error states while its
// link comes), else a YouTube embed, else a placeholder card.
export function LessonPlayer({
  lesson,
  lessonCount,
  courseId,
  courseColor,
  userId,
  videoUrl,
  videoError,
  onRetry,
  serverPosition,
}: {
  lesson: Lesson;
  lessonCount: number;
  courseId: number;
  courseColor: string;
  userId: string;
  videoUrl: string | null;
  videoError: string | null;
  onRetry: () => void;
  serverPosition: number | null | undefined;
}) {
  return (
    <>
    {/* Video player: R2 (uploaded) → YouTube preview → gradient mockup */}
    {lesson.hasR2Video && videoUrl ? (
      <LessonVideo
        key={lesson.id}
        src={videoUrl}
        storageKey={`${userId}-${lesson.id}`}
        serverPosition={serverPosition}
        onSavePosition={(seconds) => {
          const lessonId = lesson.dbId;
          if (!lessonId) return;
          // Only the position columns — leaves `completed` untouched.
          void supabase
            .from("lesson_progress")
            .upsert(
              {
                user_id: userId,
                course_id: courseId,
                lesson_id: lessonId,
                last_position_seconds: seconds,
                updated_at: new Date().toISOString(),
              },
              { onConflict: "user_id,lesson_id" }
            )
            .then(({ error }) => {
              if (error) console.warn("[learn] position sync failed", error.message);
            });
        }}
      />
    ) : lesson.hasR2Video && !videoError ? (
      <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-900 shadow-xl shadow-slate-900/15 flex items-center justify-center">
        <Loader2 className="h-8 w-8 text-white animate-spin" />
      </div>
    ) : lesson.hasR2Video && videoError ? (
      <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-900 shadow-xl shadow-slate-900/15 flex flex-col items-center justify-center text-white gap-3">
        <span className="text-sm">{videoError}</span>
        <Button
          type="button"
          variant="outline"
          onClick={onRetry}
          className="h-11 border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
        >
          <RotateCw className="h-4 w-4 mr-1.5" />
          ลองโหลดวิดีโออีกครั้ง
        </Button>
      </div>
    ) : lesson.video?.type === "youtube" ? (
      <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-900 shadow-xl shadow-slate-900/15">
        <iframe
          key={lesson.id}
          src={`https://www.youtube.com/embed/${lesson.video.id}?rel=0&modestbranding=1`}
          title={lesson.title}
          className="absolute inset-0 w-full h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    ) : (
      <div
        className={`relative aspect-video rounded-2xl overflow-hidden bg-gradient-to-br ${courseColor} shadow-xl shadow-slate-900/15`}
      >
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, var(--color-white) 1px, transparent 0)",
            backgroundSize: "28px 28px",
          }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <button
            className="group flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-full bg-white/90 shadow-2xl hover:bg-white hover:scale-110 transition-all"
            aria-label="เล่น"
          >
            <Play
              className="h-9 w-9 sm:h-10 sm:w-10 text-brand-700 ml-1"
              fill="currentColor"
            />
          </button>
        </div>
        <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-white">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/30 backdrop-blur-md px-3 py-1 text-xs font-medium">
            บทที่ {lesson.index} / {lessonCount}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/30 backdrop-blur-md px-3 py-1 text-xs font-medium">
            <Clock className="h-3 w-3" />
            {lesson.duration}
          </span>
        </div>
      </div>
    )}
    </>
  );
}
