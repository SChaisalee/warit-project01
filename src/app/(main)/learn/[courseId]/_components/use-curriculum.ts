import { useEffect, useMemo, useState } from "react";
import type { Course } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import { generateCurriculum, flattenLessons, formatDuration, type Lesson } from "@/lib/lessons";

type DBLesson = {
  id: string;
  chapter_index: number;
  lesson_index: number;
  global_index: number;
  title: string | null;
  description: string | null;
  duration_seconds: number | null;
  video_storage_key: string | null;
};

type DBChapter = {
  id: string;
  chapter_index: number;
  title: string;
};

// The course's chapters and lessons: straight from the DB once an admin has
// authored them, else the generated curriculum. `dbLessons` is [] until the
// DB answers (or when the course was never seeded).
export function useCurriculum(course: Course | null | undefined) {
  // Pull DB lesson rows so we can overlay R2 video info onto the generated
  // curriculum. If the course hasn't been seeded yet, dbLessons stays [].
  const [dbLessons, setDbLessons] = useState<DBLesson[]>([]);
  const [dbChapters, setDbChapters] = useState<DBChapter[]>([]);
  // The DB has answered (pedestals won't change under the student any more).
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!course) return;
    let active = true;
    (async () => {
      const [lsRes, chRes] = await Promise.all([
        supabase
          .from("lessons")
          .select(
            "id, chapter_index, lesson_index, global_index, title, description, duration_seconds, video_storage_key"
          )
          .eq("course_id", course.id)
          .order("global_index", { ascending: true }),
        supabase
          .from("chapters")
          .select("id, chapter_index, title")
          .eq("course_id", course.id)
          .order("chapter_index", { ascending: true }),
      ]);
      if (!active) return;
      setDbLessons((lsRes.data as DBLesson[]) ?? []);
      setDbChapters((chRes.data as DBChapter[]) ?? []);
      setLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, [course]);

  const chapters = useMemo(() => {
    if (!course) return [];

    // When the course has been authored in the DB (admin added chapters +
    // lessons), the DB is the source of truth — build the curriculum straight
    // from it so added/removed chapters and lessons show up exactly.
    if (dbChapters.length > 0 || dbLessons.length > 0) {
      const chapterMeta = new Map(
        dbChapters.map((c) => [c.chapter_index, c.title])
      );
      // Discover chapter indices from both tables in case one is sparse.
      const indices = Array.from(
        new Set([
          ...dbChapters.map((c) => c.chapter_index),
          ...dbLessons.map((l) => l.chapter_index),
        ])
      ).sort((a, b) => a - b);

      return indices.map((ci, order) => {
        const chapterLessons = dbLessons
          .filter((l) => l.chapter_index === ci)
          .sort((a, b) => a.lesson_index - b.lesson_index)
          .map((db) => {
            const seconds = db.duration_seconds ?? null;
            return {
              id: db.id,
              index: db.global_index,
              title: db.title ?? "บทเรียน",
              duration: seconds != null ? formatDuration(seconds) : "—",
              durationMinutes: seconds != null ? seconds / 60 : 0,
              dbId: db.id,
              hasR2Video: !!db.video_storage_key,
              description: db.description,
            } satisfies Lesson;
          });
        return {
          id: `ch-${ci}`,
          index: order + 1,
          title: chapterMeta.get(ci) ?? `บทที่ ${ci + 1}`,
          lessons: chapterLessons,
        };
      });
    }

    // No DB rows yet — fall back to the generated curriculum (static courses
    // that were never seeded).
    return generateCurriculum(course);
  }, [course, dbLessons, dbChapters]);

  const lessons = useMemo(() => flattenLessons(chapters), [chapters]);
  const totalMinutes = useMemo(
    () => Math.round(lessons.reduce((s, l) => s + l.durationMinutes, 0)),
    [lessons]
  );

  return { dbLessons, chapters, lessons, totalMinutes, loaded };
}
