import Link from "next/link";
import { ArrowLeft, ArrowRight, ClipboardList } from "lucide-react";
import { exercisesOnMap } from "@/components/course/JourneyMap";
import { CourseFilesButton } from "@/components/learn/CourseFiles";
import type { CourseFile } from "@/lib/course-files";

// Floating bar on the journey map: back link, course title + progress,
// exercises shortcut, study files and the continue button.
export function MapBar({
  courseId,
  courseTitle,
  chapterCount,
  completedCount,
  lessonCount,
  progress,
  exerciseSets,
  files,
  started,
  resumeTitle,
  onResume,
}: {
  courseId: number;
  courseTitle: string;
  chapterCount: number;
  completedCount: number;
  lessonCount: number;
  progress: number;
  exerciseSets: number;
  files: CourseFile[];
  /** The student has opened or finished a lesson before. */
  started: boolean;
  /** Lesson the button opens; null (everything finished) hides the button. */
  resumeTitle: string | null;
  onResume: () => void;
}) {
  // Slim bar in the bottom-right corner (over the vines, clear of the pedestals)
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-end px-4 sm:bottom-6 sm:px-6">
      <div className="pointer-events-auto flex w-full items-center gap-3 rounded-2xl border border-white/80 bg-white/80 px-3 py-2 sm:max-w-lg sm:gap-4 sm:px-4 sm:py-2.5 shadow-lg shadow-brand-900/10 backdrop-blur-md">
        <Link
          href="/my-courses"
          aria-label="กลับไปคอร์สของฉัน"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-bold text-brand-900 sm:text-base">{courseTitle}</h1>
          <div className="mt-1 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-brand-100">
              <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${progress}%` }} />
            </div>
            <span className="shrink-0 text-[11px] font-semibold text-brand-800">
              {completedCount}/{lessonCount} บทเรียน
            </span>
          </div>
        </div>
        {/* With too many chapters for a free exercises stop, reach them here. */}
        {!exercisesOnMap(chapterCount) && exerciseSets > 0 && (
          <Link
            href={`/learn/${courseId}/exercises`}
            aria-label="แบบฝึกหัด"
            title="แบบฝึกหัด"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100"
          >
            <ClipboardList className="h-4 w-4" />
          </Link>
        )}
        <CourseFilesButton files={files} />
        {resumeTitle !== null && (
          <button
            type="button"
            onClick={onResume}
            title={`${started ? "เรียนต่อ" : "เริ่มเรียน"}: ${resumeTitle}`}
            className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-gold-300 px-3 text-xs font-bold text-gold-900 shadow-[0_2px_0_#7a5a12] transition-colors hover:bg-gold-200"
          >
            {started ? "เรียนต่อ" : "เริ่มเรียน"}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
