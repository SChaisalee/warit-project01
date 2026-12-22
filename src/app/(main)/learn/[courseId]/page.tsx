"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  CheckCircle2,
  Circle,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Map as MapIcon,
} from "lucide-react";
import { JourneyMap } from "@/components/course/JourneyMap";
import { apiFetch } from "@/lib/exercises-client";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/use-user";
import { useAuth } from "@/lib/auth-context";
import { useIsCourseOwned } from "@/lib/use-ownership";
import { courses as catalog } from "@/lib/data";
import type { Course } from "@/lib/data";
import { loadCourseById } from "@/lib/courses-db";
import { isPreorder, PREORDER_TEXT } from "@/lib/preorder";
import { newerOpened, resumeIndex, type LastOpened } from "@/lib/resume";
import { OpenChatCard, useCourseLinks } from "@/components/community/OpenChat";
import { ZoomCard } from "@/components/community/ZoomRoom";
import { CourseFilesButton, useCourseFiles } from "@/components/learn/CourseFiles";
import { cameFromExercises, MapClouds, type MapStatus } from "@/components/learn/MapClouds";
import type { Lesson } from "@/lib/lessons";
import { NotOwnedState, NotFoundState } from "./_components/LearnStates";
import { useCurriculum } from "./_components/use-curriculum";
import { useLessonVideo } from "./_components/use-lesson-video";
import { LessonSidebar } from "./_components/LessonSidebar";
import { LessonPlayer } from "./_components/LessonPlayer";
import { MapBar } from "./_components/MapBar";

type SavedProgress = {
  completed?: Record<string, true>;
  activeLessonIdx?: number;
  lastOpened?: LastOpened | null;
};

function readSavedProgress(key: string): SavedProgress | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as SavedProgress) : null;
  } catch {
    // localStorage may be unavailable or hold bad JSON
    return null;
  }
}

// The course page under clouds that part once its map is ready. "wait": the
// course hasn't started, so only an admin gets a map; hold off until we know.
export default function LearnPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { profile } = useAuth();
  const [clouds, setClouds] = useState<"wait" | "cover" | "open" | "off">(() => {
    if (cameFromExercises()) return "off";
    return isPreorder(Number(courseId)) && !profile?.is_admin ? "wait" : "cover";
  });
  if (clouds === "wait" && profile) setClouds(profile.is_admin ? "cover" : "off");
  const [map, setMap] = useState<{ status: MapStatus; title: string }>({ status: "loading", title: "" });
  const onStatus = useCallback((status: MapStatus, title: string) => setMap({ status, title }), []);
  const onOpen = useCallback(() => setClouds("open"), []);
  const onDone = useCallback(() => setClouds("off"), []);

  return (
    <>
      <LearnCourse onStatus={onStatus} zoomed={clouds === "cover"} />
      {(clouds === "cover" || clouds === "open") && (
        <MapClouds status={map.status} title={map.title} onOpen={onOpen} onDone={onDone} />
      )}
    </>
  );
}

function LearnCourse({
  onStatus,
  zoomed,
}: {
  onStatus: (status: MapStatus, courseTitle: string) => void;
  zoomed: boolean;
}) {
  const { courseId } = useParams<{ courseId: string }>();
  const router = useRouter();
  const { user, loading: userLoading } = useUser();
  const numericId = Number(courseId);
  const { owned: ownedReal, loading: ownershipLoading } =
    useIsCourseOwned(numericId);
  const { profile } = useAuth();
  // Admins can preview any course without buying — they're the ones who
  // uploaded the videos in the first place.
  const owned = ownedReal || !!profile?.is_admin;
  // undefined = still resolving; null = confirmed not found
  const [loadedCourse, setCourse] = useState<Course | undefined | null>(() =>
    catalog.find((c) => c.id === numericId)
  );
  // Non-numeric route param (e.g. /learn/abc) -> treat as not found.
  const course = Number.isFinite(numericId) ? loadedCourse : null;
  useEffect(() => {
    if (course !== undefined) return;
    let active = true;
    (async () => {
      const found = await loadCourseById(catalog, supabase, numericId);
      if (active) setCourse(found);
    })();
    return () => {
      active = false;
    };
  }, [course, numericId]);


  const { dbLessons, chapters, lessons, totalMinutes, loaded: curriculumLoaded } = useCurriculum(course);

  const [activeLessonIdx, setActiveLessonIdx] = useState(0);
  const [completed, setCompleted] = useState<Record<string, true>>({});
  // The lesson studied last (here or on another device): เรียนต่อ returns to it.
  const [lastOpened, setLastOpened] = useState<LastOpened | null>(null);
  const resumeIdx = useMemo(() => resumeIndex(lessons, completed, lastOpened), [lessons, completed, lastOpened]);
  // Opening a course lands on the journey map; picking a node opens a lesson.
  const [view, setView] = useState<"map" | "lesson">("map");
  // Back/Forward move between the map and the lesson opened from it.
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      setView(e.state?.journey === "lesson" ? "lesson" : "map");
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);


  const activeLessonForFetch = lessons[activeLessonIdx];
  const { url: r2VideoUrl, error: r2VideoError, retry: retryVideo } = useLessonVideo(
    user?.id,
    activeLessonForFetch?.dbId,
    activeLessonForFetch?.hasR2Video
  );

  // Redirect logged-out users to login
  useEffect(() => {
    if (!userLoading && !user) {
      router.replace(`/login?next=/learn/${courseId}`);
    }
  }, [userLoading, user, router, courseId]);

  // Load saved progress from localStorage once per user + course, during
  // render so the first paint already shows it (and the save below never
  // writes the empty starting state over it).
  const progressKey =
    course && user ? `learn-progress-${user.id}-${course.id}` : null;
  const [loadedProgressKey, setLoadedProgressKey] = useState<string | null>(null);
  if (progressKey !== loadedProgressKey) {
    setLoadedProgressKey(progressKey);
    const saved = progressKey ? readSavedProgress(progressKey) : null;
    if (saved?.completed) setCompleted(saved.completed);
    if (saved?.lastOpened) setLastOpened(saved.lastOpened);
    if (typeof saved?.activeLessonIdx === "number") {
      setActiveLessonIdx(saved.activeLessonIdx);
    }
  }

  // Persist progress
  useEffect(() => {
    if (!course || !user) return;
    try {
      const key = `learn-progress-${user.id}-${course.id}`;
      localStorage.setItem(
        key,
        JSON.stringify({ completed, activeLessonIdx, lastOpened, resumeIdx })
      );
    } catch {
      // ignore
    }
  }, [completed, activeLessonIdx, lastOpened, resumeIdx, course, user]);

  // Cross-device progress: lesson_progress rows exist only for DB-backed
  // lessons (lesson_id is a FK to lessons.id). Synthetic/generated lessons stay
  // in localStorage only.
  const dbLessonIdSet = useMemo(
    () => new Set(dbLessons.map((l) => l.id)),
    [dbLessons]
  );

  // Last watched second per DB lesson, synced from lesson_progress.
  const [positions, setPositions] = useState<Record<string, number>>({});

  // Overlay server progress on top of the localStorage cache (server wins).
  useEffect(() => {
    if (!user || !course || dbLessons.length === 0) return;
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("lesson_progress")
        .select("lesson_id, completed, last_position_seconds, updated_at")
        .eq("user_id", user.id)
        .eq("course_id", course.id);
      if (!active || !data) return;
      const latest = (data as { lesson_id: string; updated_at: string }[])
        .map((r) => ({ id: r.lesson_id, at: Date.parse(r.updated_at) }))
        .reduce<LastOpened | null>((a, b) => (a && a.at >= b.at ? a : b), null);
      setLastOpened((prev) => newerOpened(prev, latest));
      setPositions(
        Object.fromEntries(
          (data as { lesson_id: string; last_position_seconds: number | null }[])
            .filter((r) => (r.last_position_seconds ?? 0) > 0)
            .map((r) => [r.lesson_id, r.last_position_seconds as number])
        )
      );
      setCompleted((prev) => {
        const next = { ...prev };
        for (const row of data as {
          lesson_id: string;
          completed: boolean;
        }[]) {
          if (row.completed) next[row.lesson_id] = true;
          else delete next[row.lesson_id];
        }
        return next;
      });
    })();
    return () => {
      active = false;
    };
  }, [user, course, dbLessons.length]);

  // Exercise sets for the map's exercises stop (published only; the API checks
  // ownership again). null = none / couldn't load → the stop says "soon".
  const [exerciseStats, setExerciseStats] = useState<{ sets: number; done: number } | null>(null);
  useEffect(() => {
    if (!user || !owned || !course) return;
    let active = true;
    apiFetch<{ sets: { attempts: number }[] }>(`/api/exercises/course/${course.id}`)
      .then((r) => {
        if (active) {
          setExerciseStats({ sets: r.sets.length, done: r.sets.filter((x) => x.attempts > 0).length });
        }
      })
      .catch(() => {
        if (active) setExerciseStats(null);
      });
    return () => {
      active = false;
    };
  }, [user, owned, course]);

  // The course's LINE Open Chat and Zoom room (buyers only; the API checks the
  // purchase). Shown on the "not started yet" page; once the course is open they are
  // reached from the คอร์สของฉัน card instead of the map.
  const { chats, zooms } = useCourseLinks(
    course && isPreorder(course.id) ? [course.id] : [],
    !!user && owned && !!course
  );
  const chatUrl = course ? chats[course.id] : undefined;
  const zoomUrl = course ? zooms[course.id] : undefined;
  // Study PDFs (none until the course starts).
  const files = useCourseFiles(course?.id ?? 0, !!user && owned && !!course && !isPreorder(course.id));

  // Tell the clouds over this page when to part, or that no map is coming.
  const [mapReady, setMapReady] = useState(false);
  const onMapReady = useCallback(() => setMapReady(true), []);
  const resolving = userLoading || ownershipLoading || course === undefined;
  const hasMap =
    !!user && !!course && owned && !(isPreorder(course.id) && !profile?.is_admin) && lessons.length > 0;
  const mapStatus: MapStatus = resolving ? "loading" : !hasMap ? "none" : mapReady && curriculumLoaded ? "ready" : "loading";
  const courseTitle = course?.title ?? "";
  useEffect(() => onStatus(mapStatus, courseTitle), [onStatus, mapStatus, courseTitle]);

  if (userLoading || !user || ownershipLoading || course === undefined) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 text-brand-600 animate-spin" />
      </div>
    );
  }

  if (course === null) {
    return (
      <NotFoundState
        title="ไม่พบคอร์สนี้"
        message="คอร์สที่คุณค้นหาอาจถูกลบหรือไม่มีอยู่ในระบบ"
      />
    );
  }

  if (!owned) {
    return <NotOwnedState courseId={course.id} title={course.title} />;
  }

  // Bought, but classes haven't started yet (admins can still preview it).
  if (isPreorder(course.id) && !profile?.is_admin) {
    return (
      <NotFoundState title={PREORDER_TEXT.startLabel} message={PREORDER_TEXT.waiting}>
        {(chatUrl || zoomUrl) && (
          <div className="mb-8 space-y-2 rounded-3xl bg-white/90 p-2 backdrop-blur-md">
            {zoomUrl && <ZoomCard url={zoomUrl} />}
            {chatUrl && <OpenChatCard url={chatUrl} />}
          </div>
        )}
      </NotFoundState>
    );
  }

  // A DB course can exist with chapters but no lessons yet. Guard against an
  // empty curriculum so we don't crash on activeLesson.id below.
  if (lessons.length === 0) {
    return (
      <NotFoundState
        title="คอร์สนี้ยังไม่มีบทเรียน"
        message="ผู้สอนกำลังเตรียมเนื้อหา กรุณากลับมาใหม่อีกครั้ง"
      />
    );
  }

  const activeLesson = lessons[activeLessonIdx] ?? lessons[0];
  const completedCount = Object.keys(completed).length;
  const progress = lessons.length > 0 ? Math.round((completedCount / lessons.length) * 100) : 0;
  const isLessonComplete = (lesson: Lesson) => !!completed[lesson.id];

  const goToLesson = (idx: number) => {
    if (idx < 0 || idx >= lessons.length) return;
    setActiveLessonIdx(idx);
    setLastOpened({ id: lessons[idx].id, at: Date.now() });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Lesson to continue with (null when all are finished), and its chapter:
  // where the explorer stands on the map.
  const resumeLesson = resumeIdx === null ? null : lessons[resumeIdx];
  const resumeChapterIdx = resumeLesson
    ? chapters.findIndex((ch) => ch.lessons.some((l) => l.id === resumeLesson.id))
    : -1;

  // From the map: a chapter opens at the lesson to continue with when that is
  // in it, else at its first unfinished lesson (or its first).
  const openChapter = (chapterIdx: number) => {
    const chapterLessons = chapters[chapterIdx]?.lessons ?? [];
    const target =
      chapterIdx === resumeChapterIdx
        ? resumeLesson
        : (chapterLessons.find((l) => !completed[l.id]) ?? chapterLessons[0]);
    if (!target) return;
    const idx = lessons.findIndex((l) => l.id === target.id);
    if (idx < 0) return;
    setActiveLessonIdx(idx);
    setLastOpened({ id: target.id, at: Date.now() });
    setView("lesson");
    // Give the lesson its own history entry, so the browser's Back button
    // (or a back swipe) returns to the map instead of leaving the course.
    window.history.pushState({ journey: "lesson" }, "");
    window.scrollTo({ top: 0 });
  };

  const backToMap = () => {
    // Undo the entry pushed by openChapter; the popstate handler shows the map.
    if (window.history.state?.journey === "lesson") {
      window.history.back();
      return;
    }
    setView("map");
    window.scrollTo({ top: 0 });
  };

  const toggleComplete = (lessonId: string) => {
    const nowComplete = !completed[lessonId];
    setCompleted((prev) => {
      const next = { ...prev };
      if (nowComplete) next[lessonId] = true;
      else delete next[lessonId];
      return next;
    });
    // Persist DB-backed lessons to lesson_progress (fire-and-forget; localStorage
    // already covers the offline + synthetic-lesson cases).
    if (user && dbLessonIdSet.has(lessonId)) {
      void supabase
        .from("lesson_progress")
        .upsert(
          {
            user_id: user.id,
            course_id: course.id,
            lesson_id: lessonId,
            completed: nowComplete,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,lesson_id" }
        )
        .then(({ error }) => {
          if (error) {
            console.warn("[learn] progress sync failed", error.message);
          }
        });
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      {/* Top breadcrumb (the map view carries its own back link) */}
      <div className={`border-b border-white/10 ${view === "map" ? "hidden" : ""}`}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4">
          <nav className="flex items-center gap-1.5 text-sm text-night-muted min-w-0">
            <Link href="/" className="hover:text-night-ink transition-colors">
              หน้าแรก
            </Link>
            <ChevronRight className="h-4 w-4 flex-shrink-0" />
            <Link
              href="/my-courses"
              className="hover:text-night-ink transition-colors"
            >
              คอร์สของฉัน
            </Link>
            <ChevronRight className="h-4 w-4 flex-shrink-0" />
            <span className="text-night-ink font-medium truncate">
              {course.title}
            </span>
          </nav>
        </div>
      </div>

      {view === "map" ? (
        // Full-bleed map: runs under the transparent navbar and fills the
        // screen; the title and progress float on top of it.
        <div className="relative -mt-16 h-[100svh] min-h-[560px]">
          <JourneyMap
            chapters={chapters}
            completed={completed}
            currentIdx={resumeChapterIdx}
            onSelectChapter={openChapter}
            exercises={exerciseStats}
            onSelectExercises={() => router.push(`/learn/${course.id}/exercises`)}
            onReady={onMapReady}
            zoomed={zoomed}
          >
            <MapBar
              courseId={course.id}
              courseTitle={course.title}
              chapterCount={chapters.length}
              completedCount={completedCount}
              lessonCount={lessons.length}
              progress={progress}
              exerciseSets={exerciseStats?.sets ?? 0}
              files={files}
              started={lastOpened !== null || completedCount > 0}
              resumeTitle={resumeLesson?.title ?? null}
              onResume={() => openChapter(resumeChapterIdx)}
            />
          </JourneyMap>
        </div>
      ) : (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={backToMap}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/70 px-4 py-2 text-sm font-medium text-brand-800 shadow-sm backdrop-blur-md transition-colors hover:bg-white"
          >
            <MapIcon className="h-4 w-4" />
            กลับไปที่แผนที่
          </button>
          <CourseFilesButton files={files} className="h-[38px] border border-white/80 bg-white/70 px-4 text-sm shadow-sm backdrop-blur-md hover:bg-white" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* Main video + lesson content */}
          <div className="lg:col-span-2 space-y-6">
            <motion.div
              key={activeLesson.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <LessonPlayer
                lesson={activeLesson}
                lessonCount={lessons.length}
                courseId={course.id}
                courseColor={course.color}
                userId={user.id}
                videoUrl={r2VideoUrl}
                videoError={r2VideoError}
                onRetry={retryVideo}
                serverPosition={activeLesson.dbId ? positions[activeLesson.dbId] : null}
              />

              {/* Navigation */}
              <div className="flex flex-col sm:flex-row gap-3 mt-6">
                <Button
                  onClick={() => goToLesson(activeLessonIdx - 1)}
                  disabled={activeLessonIdx === 0}
                  variant="outline"
                  className="border-slate-200 text-slate-700 disabled:opacity-50"
                >
                  <ArrowLeft className="h-4 w-4 mr-1.5" />
                  บทก่อนหน้า
                </Button>
                <Button
                  onClick={() => toggleComplete(activeLesson.id)}
                  variant={isLessonComplete(activeLesson) ? "default" : "outline"}
                  className={
                    isLessonComplete(activeLesson)
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                      : "border-brand-200 text-brand-700 hover:bg-brand-50"
                  }
                >
                  {isLessonComplete(activeLesson) ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 mr-1.5" />
                      เรียนจบแล้ว
                    </>
                  ) : (
                    <>
                      <Circle className="h-4 w-4 mr-1.5" />
                      ทำเครื่องหมายว่าจบ
                    </>
                  )}
                </Button>
                <Button
                  onClick={() => {
                    if (!isLessonComplete(activeLesson)) {
                      toggleComplete(activeLesson.id);
                    }
                    goToLesson(activeLessonIdx + 1);
                  }}
                  disabled={activeLessonIdx === lessons.length - 1}
                  className="flex-1 bg-brand-700 hover:bg-brand-800 text-white disabled:opacity-50"
                >
                  บทต่อไป
                  <ArrowRight className="h-4 w-4 ml-1.5" />
                </Button>
              </div>
            </motion.div>
          </div>

          {/* Sidebar: chapters + lessons */}
          <LessonSidebar
            chapters={chapters}
            lessons={lessons}
            activeLessonIdx={activeLessonIdx}
            completed={completed}
            totalMinutes={totalMinutes}
            onSelect={goToLesson}
          />
        </div>
      </div>
      )}
    </div>
  );
}

