import Link from "next/link";
import { CourseTicket } from "@/components/course/CourseTicket";
import { ComingSoonTicket } from "@/components/course/ComingSoonTicket";
import { courses } from "@/lib/data";
import { ATLAS_COURSE_ID } from "@/lib/atlas";
import { COMING_SOON_COURSES } from "@/lib/sale-policy";

// Portrait course cards styled as boarding passes (ATLAS travel theme): the
// course on sale plus the ones coming soon — the same set as /courses.
export function PopularCourses() {
  const atlas = courses.find((c) => c.id === ATLAS_COURSE_ID);

  return (
    <section id="courses" className="pt-10 pb-16 lg:pt-16 lg:pb-20 scroll-mt-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <p className="text-xs tracking-[0.3em] text-night-accent font-semibold">
            OUR ROUTES
          </p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-bold text-night-ink">
            คอร์สแนะนำ
          </h2>
          <p className="mt-3 text-night-body">
            เลือกเส้นทางที่ใช่ แล้วออกเดินทางไปด้วยกัน
          </p>
        </div>

        {/* Portrait boarding-pass cards: one swipeable row below lg (bleeding
            to the screen edge so the next card peeks in), a 3-up grid on lg+.
            The vertical padding keeps hover lift and shadows from clipping. */}
        <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pt-1 pb-6 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-6 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
          {atlas && (
            <div className="grid w-[78%] max-w-xs shrink-0 snap-start sm:w-[45%] lg:w-auto lg:max-w-none">
              <CourseTicket course={atlas} />
            </div>
          )}
          {COMING_SOON_COURSES.map((c) => (
            <div key={c.key} className="grid w-[78%] max-w-xs shrink-0 snap-start sm:w-[45%] lg:w-auto lg:max-w-none">
              <ComingSoonTicket course={c} />
            </div>
          ))}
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
