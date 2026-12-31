import Image from "next/image";
import Link from "next/link";
import { isPreorder, PREORDER_TEXT } from "@/lib/preorder";
import {
  BookOpen,
  Bug,
  CheckCircle2,
  Clock,
  Dna,
  Flag,
  Globe2,
  HeartPulse,
  Microscope,
  Plane,
  Sprout,
  Trees,
  Brain,
  Bird,
  type LucideIcon,
} from "lucide-react";
import type { Course } from "@/lib/data";

// Cover illustration per course topic (static catalog ids).
const TOPIC_ICON: Record<number, LucideIcon> = {
  1: Microscope,
  2: Dna,
  3: Bird,
  4: Bug,
  5: Sprout,
  6: HeartPulse,
  7: Brain,
  8: Trees,
  9: Flag,
  10: Globe2,
};

// Real cover art (1600x1000), shown instead of the drawn map when there is one.
const COVER_IMAGE: Record<number, string> = {
  10: "/covers/bio-atlas.webp",
};

// "ชีววิทยา ม.4 เทอม 2: พันธุศาสตร์…" -> { route: "ชีววิทยา ม.4 เทอม 2", topic: "พันธุศาสตร์…" }
function splitTitle(title: string) {
  const i = title.indexOf(":");
  return i === -1
    ? { route: "", topic: title }
    : { route: title.slice(0, i).trim(), topic: title.slice(i + 1).trim() };
}

// Portrait boarding-pass course card (ATLAS travel theme). When `owned`,
// it links straight to the lesson player instead of the sales page.
export function CourseTicket({ course, owned = false }: { course: Course; owned?: boolean }) {
  const { route, topic } = splitTitle(course.title);
  const isExam = course.level === "ระดับสูง";
  const Icon = TOPIC_ICON[course.id] ?? BookOpen;
  const cover = COVER_IMAGE[course.id];
  const preorder = isPreorder(course.id);
  return (
    <Link
      href={owned && !preorder ? `/learn/${course.id}` : `/courses/${course.id}`}
      className={`group flex flex-col overflow-hidden rounded-3xl border bg-white/90 backdrop-blur-md shadow-lg shadow-brand-900/5 transition-all hover:-translate-y-1 hover:bg-white hover:shadow-xl hover:shadow-brand-900/10 ${
        isExam ? "border-gold-300/80" : "border-white/80"
      }`}
    >
      {/* Cover: course colour with a soft landscape */}
      <div className={`relative aspect-[16/10] overflow-hidden bg-gradient-to-br ${course.color}`}>
        {cover ? (
          <Image
            src={cover}
            alt=""
            fill
            sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <>
            {/* map grid + dotted route with a destination pin */}
            <svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
              <g stroke="var(--color-white)" strokeOpacity="0.12" strokeWidth="1">
                {[30, 60, 90, 120].map((y) => (
                  <line key={y} x1="0" x2="200" y1={y} y2={y} />
                ))}
                {[40, 80, 120, 160].map((x) => (
                  <line key={x} y1="0" y2="150" x1={x} x2={x} />
                ))}
              </g>
              <path
                d="M18 128 C50 100 60 135 95 112 S150 70 176 44"
                fill="none"
                stroke="var(--color-white)"
                strokeOpacity="0.55"
                strokeWidth="2"
                strokeDasharray="3 5"
                strokeLinecap="round"
              />
              <circle cx="18" cy="128" r="3.5" fill="var(--color-white)" fillOpacity="0.8" />
              <path d="M0 150 L0 118 C30 104 60 112 90 120 S150 128 200 110 V150 Z" fill="var(--color-white)" opacity="0.14" />
            </svg>
            {/* topic illustration on a soft halo */}
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="absolute h-28 w-28 rounded-full bg-white/10" />
              <span className="absolute h-20 w-20 rounded-full bg-white/15" />
              <Icon
                className="relative h-12 w-12 text-white drop-shadow-[0_4px_10px_rgba(0,0,0,0.25)] transition-transform duration-500 group-hover:scale-110"
                strokeWidth={1.6}
                aria-hidden="true"
              />
            </div>
            <Plane
              className="absolute right-4 top-4 h-5 w-5 -rotate-12 text-white/80 transition-transform duration-500 group-hover:translate-x-2 group-hover:-translate-y-1"
              aria-hidden="true"
            />
          </>
        )}
        <span className="absolute left-4 top-4 rounded-full bg-white/20 px-2.5 py-1 text-[0.7rem] font-medium tracking-wider text-white backdrop-blur-md">
          WB{String(course.id).padStart(3, "0")}
        </span>
        {preorder && (
          <span
            className={`absolute bottom-3 rounded-full bg-gold-400 px-2.5 py-1 text-[0.7rem] font-semibold text-brand-900 shadow-sm ${
              cover ? "right-4" : "left-4"
            }`}
          >
            {PREORDER_TEXT.startLabel}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p
          className={`text-xs tracking-wide ${
            isExam ? "font-semibold text-gold-800" : "text-brand-700"
          }`}
        >
          {isExam ? "FINAL DESTINATION" : route || course.category}
        </p>
        <h3 className="mt-1.5 min-h-[3.5rem] text-lg font-semibold leading-snug text-slate-900 line-clamp-2 transition-colors group-hover:text-brand-700">
          {topic}
        </h3>
        {(course.lessons > 0 || course.hours > 0) && (
          <div className="mt-3 flex items-center gap-4 text-sm text-slate-500">
            {course.lessons > 0 && (
              <span className="flex items-center gap-1.5">
                <BookOpen className="h-4 w-4" />
                {course.lessons} บท
              </span>
            )}
            {course.hours > 0 && (
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4" />
                {course.hours} ชม.
              </span>
            )}
          </div>
        )}
      </div>

      {/* Ticket stub */}
      {owned ? (
        <div className="mt-auto flex items-center justify-between border-t-2 border-dashed border-emerald-200 bg-emerald-50/70 px-5 py-4">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            เป็นเจ้าของแล้ว
          </span>
          <span className="text-sm font-medium text-emerald-700 group-hover:underline">
            {preorder ? "ดูรายละเอียด →" : "เข้าเรียน →"}
          </span>
        </div>
      ) : (
        <div
          className={`mt-auto flex items-center justify-between border-t-2 border-dashed px-5 py-4 ${
            isExam ? "border-gold-300 bg-gold-100/60" : "border-brand-200/80 bg-brand-100/40"
          }`}
        >
          <span className="flex items-baseline gap-2">
            <span className={`text-xl font-bold ${isExam ? "text-gold-800" : "text-brand-700"}`}>
              ฿{course.price.toLocaleString()}
            </span>
            {course.originalPrice > course.price && (
              <span className="text-sm text-slate-400 line-through">฿{course.originalPrice.toLocaleString()}</span>
            )}
          </span>
          <span
            className={`text-sm font-medium ${isExam ? "text-gold-800" : "text-brand-700"} group-hover:underline`}
          >
            ดูคอร์ส →
          </span>
        </div>
      )}
    </Link>
  );
}
