"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";
import { courses as staticCatalog, type Course } from "@/lib/data";
import { dbRowToCourse, type DBCourseRow } from "@/lib/courses-db";
import { useOwnedCourseIds } from "@/lib/use-ownership";
import { ATLAS_COURSE_ID } from "@/lib/atlas";
import { COMING_SOON_COURSES } from "@/lib/sale-policy";
import { CourseTicket } from "@/components/course/CourseTicket";
import { ComingSoonTicket } from "@/components/course/ComingSoonTicket";

// The catalog shows what is on sale (ATLAS) plus the courses that are on their
// way. Older courses stay in the system — existing students keep learning in
// "คอร์สของฉัน" — they just aren't listed here.
const atlas = staticCatalog.find((c) => c.id === ATLAS_COURSE_ID);

export default function CoursesPage() {
  const ownedIds = useOwnedCourseIds();
  // Admin-created courses (ids ≥ 100) that are published in the database.
  const [dbCourses, setDbCourses] = useState<Course[]>([]);

  useEffect(() => {
    let active = true;
    supabase
      .from("courses")
      .select("*")
      .eq("is_published", true)
      .gte("id", 100)
      .order("id")
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.error("[courses] published DB courses failed", error.message);
          return;
        }
        setDbCourses(((data as DBCourseRow[]) ?? []).map(dbRowToCourse));
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      {/* Breadcrumb */}
      <div className="border-b border-white/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4">
          <nav className="flex items-center gap-1.5 text-sm text-night-muted">
            <Link href="/" className="hover:text-night-ink transition-colors">
              หน้าแรก
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="text-night-ink font-medium">คอร์สเรียนทั้งหมด</span>
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {/* Page header */}
        <div className="max-w-3xl mb-6">
          <Badge className="bg-white/70 text-brand-800 border border-white/80 backdrop-blur-md hover:bg-white/70 mb-3">
            คอร์สเรียนทั้งหมด
          </Badge>
          <h1 className="text-3xl lg:text-4xl font-bold text-night-ink mb-2">
            คอร์สชีววิทยา
          </h1>
          <p className="text-night-body leading-relaxed">
            เริ่มเดินทางกับ BIO Atlas คอร์สชีววิทยา ม.4–6 ครบทุกบท สอนโดยพี่ปลื้ม
            และติดตามคอร์สใหม่ที่กำลังจะเปิดเร็ว ๆ นี้
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {atlas && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="grid"
            >
              <CourseTicket course={atlas} owned={ownedIds?.has(atlas.id) ?? false} />
            </motion.div>
          )}
          {dbCourses.map((course, i) => (
            <motion.div
              key={course.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: (i + 1) * 0.05 }}
              className="grid"
            >
              <CourseTicket course={course} owned={ownedIds?.has(course.id) ?? false} />
            </motion.div>
          ))}
          {COMING_SOON_COURSES.map((c, i) => (
            <motion.div
              key={c.key}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: (i + 1) * 0.05 }}
              className="grid"
            >
              <ComingSoonTicket course={c} />
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
