"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { courses as staticCatalog } from "@/lib/data";
import type { Course } from "@/lib/data";
import { useOwnedCourseIds } from "@/lib/use-ownership";
import { mergeCourses, type DBCourseRow } from "@/lib/courses-db";
import { supabase } from "@/lib/supabase";
import { ATLAS_COURSE_ID } from "@/lib/atlas";
import { CourseTicket } from "@/components/course/CourseTicket";

export default function CoursesPage() {
  const ownedIds = useOwnedCourseIds();

  // Start with the static catalog so the page paints something instantly;
  // hydrate with DB rows once available.
  const [courses, setCourses] = useState<Course[]>(staticCatalog);
  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("courses")
        .select("*")
        .eq("is_published", true)
        .order("id", { ascending: true });
      if (!active) return;
      setCourses(mergeCourses(staticCatalog, (data as DBCourseRow[]) ?? []));
    })();
    return () => {
      active = false;
    };
  }, []);

  // Flagship ATLAS first, then curriculum order (ม.4 → ม.6 → A-Level).
  const sortedCourses = useMemo(
    () =>
      [...courses].sort(
        (a, b) =>
          Number(b.id === ATLAS_COURSE_ID) - Number(a.id === ATLAS_COURSE_ID) ||
          a.id - b.id
      ),
    [courses]
  );

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      {/* Breadcrumb */}
      <div className="border-b border-white/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4">
          <nav className="flex items-center gap-1.5 text-sm text-slate-500">
            <Link href="/" className="hover:text-brand-700 transition-colors">
              หน้าแรก
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="text-slate-900 font-medium">คอร์สเรียนทั้งหมด</span>
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        {/* Page header */}
        <div className="max-w-3xl mb-10">
          <Badge className="bg-white/70 text-brand-800 border border-white/80 backdrop-blur-md hover:bg-white/70 mb-4">
            คอร์สเรียนทั้งหมด
          </Badge>
          <h1 className="text-3xl lg:text-4xl font-bold text-brand-900 mb-3">
            คอร์สชีววิทยาทั้งหมด
          </h1>
          <p className="text-slate-600 leading-relaxed">
            {courses.length} คอร์ส ครอบคลุมชีววิทยา ม.4–6 ทุกบท
            และตะลุยโจทย์ A-Level สอนโดยครูวริศ
          </p>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {sortedCourses.map((course, i) => (
            <motion.div
              key={course.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: Math.min(i, 6) * 0.04 }}
              className="flex"
            >
              <CourseTicket course={course} owned={ownedIds?.has(course.id) ?? false} />
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
