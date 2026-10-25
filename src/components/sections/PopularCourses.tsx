import Link from "next/link";
import { CourseTicket } from "@/components/course/CourseTicket";
import { courses } from "@/lib/data";
import { ATLAS_COURSE_ID, POPULAR_COURSE_IDS } from "@/lib/atlas";

// Portrait course cards styled as boarding passes (ATLAS travel theme).
export function PopularCourses() {
  const picks = POPULAR_COURSE_IDS.map((id) => courses.find((c) => c.id === id)).filter(
    (c): c is NonNullable<typeof c> => !!c && c.id !== ATLAS_COURSE_ID
  );

  return (
    <section id="courses" className="pt-10 pb-16 lg:pt-16 lg:pb-20 scroll-mt-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <p className="text-xs tracking-[0.3em] text-brand-700 font-semibold">
            POPULAR ROUTES
          </p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-bold text-brand-900">
            คอร์สยอดนิยม
          </h2>
          <p className="mt-3 text-brand-800/80">
            เลือกเส้นทางที่ใช่ แล้วออกเดินทางไปด้วยกัน
          </p>
        </div>

        {/* Portrait boarding-pass cards */}
        <div className="mx-auto grid max-w-sm grid-cols-1 gap-6 sm:max-w-none sm:grid-cols-2 lg:grid-cols-4">
          {picks.map((course) => {
            return <CourseTicket key={course.id} course={course} />;
          })}
        </div>

        <div className="mt-10 text-center">
          <Link
            href="/courses"
            className="inline-flex h-11 items-center rounded-full bg-white/70 px-6 text-sm font-medium text-brand-800 shadow-sm backdrop-blur-md hover:bg-white"
          >
            ดูคอร์สทั้งหมด
          </Link>
        </div>
      </div>
    </section>
  );
}
