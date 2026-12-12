import { Hourglass, Lock } from "lucide-react";
import type { ComingSoonCourse } from "@/lib/sale-policy";

// Placeholder boarding pass for a course that hasn't launched. Same shape as
// CourseTicket so the row reads as one set, but quieter: muted cover, a route
// that ends in a question mark, and no link — nothing here can be opened,
// added to the cart or bought.
export function ComingSoonTicket({ course }: { course: ComingSoonCourse }) {
  return (
    <article
      aria-label={`${course.title} (เร็ว ๆ นี้)`}
      className="flex h-full flex-col overflow-hidden rounded-3xl border border-white/80 bg-white/55 shadow-lg shadow-brand-900/5 backdrop-blur-md"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-brand-300 via-brand-400 to-brand-600">
        <svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <g stroke="var(--color-white)" strokeOpacity="0.14" strokeWidth="1">
            {[30, 60, 90, 120].map((y) => (
              <line key={y} x1="0" x2="200" y1={y} y2={y} />
            ))}
            {[40, 80, 120, 160].map((x) => (
              <line key={x} y1="0" y2="150" x1={x} x2={x} />
            ))}
          </g>
          <path
            d="M18 128 C50 100 60 135 95 112 S140 84 150 66"
            fill="none"
            stroke="var(--color-white)"
            strokeOpacity="0.55"
            strokeWidth="2"
            strokeDasharray="3 5"
            strokeLinecap="round"
          />
          <circle cx="18" cy="128" r="3.5" fill="var(--color-white)" fillOpacity="0.8" />
          <text x="158" y="60" fontSize="22" fontWeight="700" fill="var(--color-white)" fillOpacity="0.75">
            ?
          </text>
          <path d="M0 150 L0 118 C30 104 60 112 90 120 S150 128 200 110 V150 Z" fill="var(--color-white)" opacity="0.14" />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="absolute h-28 w-28 rounded-full bg-white/10" />
          <span className="absolute h-20 w-20 rounded-full bg-white/15" />
          <Hourglass className="relative h-11 w-11 text-white" strokeWidth={1.6} aria-hidden="true" />
        </div>
        <span className="absolute left-4 top-4 rounded-full bg-gold-300 px-2.5 py-1 font-display text-xs font-bold tracking-[0.2em] text-gold-900">
          COMING SOON
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs tracking-wide text-brand-700">{course.label}</p>
        <h3 className="mt-1.5 text-lg font-semibold leading-snug text-slate-900">{course.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{course.blurb}</p>
      </div>

      <div className="mt-auto flex items-center justify-between border-t-2 border-dashed border-slate-200 bg-slate-50/70 px-5 py-4">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-600">
          <Lock className="h-4 w-4" aria-hidden="true" />
          ยังไม่เปิดขาย
        </span>
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="cursor-not-allowed rounded-full bg-slate-200/80 px-3 py-1.5 text-xs font-semibold text-slate-500"
        >
          เร็ว ๆ นี้
        </button>
      </div>
    </article>
  );
}
