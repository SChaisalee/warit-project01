"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Chapter } from "@/lib/lessons";

// Journey map shown when a student opens a course. The drawn map has a blue
// path; every chapter gets a white pedestal spaced evenly along that path in
// study order (start = the cell city, bottom-left; end = the purple forest).
// Three stars in front of each pedestal turn gold as the chapter's lessons are
// finished (one per third). The explorer stands on the chapter in progress.
// No chapter numbers: the start sign and the goal flag show the direction.
//
// Art pieces (cut out, WebP) live in /public/journey.

const MAP = {
  w: 2986,
  h: 1280,
  src: "/journey/map-atlas-2986.webp",
  srcSet: "/journey/map-atlas-1600.webp 1600w, /journey/map-atlas-2986.webp 2986w",
};

// Centre line of the blue path, in map-image pixels, in study order. The path
// runs in two visible stretches: from the cell city to the tunnel mouth, then
// (after the tunnel through the mountain) from the ruins to the forest. No
// pedestal is placed inside the tunnel.
const ROUTE: [number, number][][] = [
  [
    [1120, 1035], [1200, 1060], [1300, 1048], [1400, 1008], [1500, 989],
    [1600, 1008], [1700, 1054], [1800, 1068], [1900, 1026], [1950, 970],
    [2000, 915], [2060, 860], [2110, 800], [2135, 755],
  ],
  [
    [1985, 488], [1929, 483], [1832, 489], [1747, 538], [1699, 592],
    [1626, 629], [1528, 628], [1444, 588], [1371, 558], [1298, 564],
    [1225, 600], [1152, 643], [1079, 670], [1006, 672], [946, 688],
    [909, 722], [891, 769], [897, 799],
  ],
];

// Keep the first and last pedestals this far (map px) in from the path ends.
const END_INSET = 30;

const segLen = (a: [number, number], b: [number, number]) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// Point at distance d along the whole route (the tunnel is skipped).
function pointAt(d: number): [number, number] {
  let rest = d;
  for (const stretch of ROUTE) {
    for (let i = 1; i < stretch.length; i++) {
      const l = segLen(stretch[i - 1], stretch[i]);
      if (rest <= l) {
        const t = l === 0 ? 0 : rest / l;
        const [ax, ay] = stretch[i - 1];
        const [bx, by] = stretch[i];
        return [ax + (bx - ax) * t, ay + (by - ay) * t];
      }
      rest -= l;
    }
  }
  const last = ROUTE[ROUTE.length - 1];
  return last[last.length - 1];
}

// Horizontal span (map px) that must stay on screen: the path plus the start
// sign and goal flag beside it. The map is cropped around it, never into it.
const ROUTE_XS = ROUTE.flat().map(([x]) => x);
const KEEP_MIN_X = Math.min(...ROUTE_XS) - 220;
const KEEP_MAX_X = Math.max(...ROUTE_XS) + 160;

const ROUTE_LEN = ROUTE.reduce(
  (sum, stretch) => sum + stretch.slice(1).reduce((s, p, i) => s + segLen(stretch[i], p), 0),
  0,
);

function placePedestals(count: number): [number, number][] {
  if (count <= 0) return [];
  if (count === 1) return [pointAt(END_INSET)];
  const usable = ROUTE_LEN - END_INSET * 2;
  return Array.from({ length: count }, (_, i) => pointAt(END_INSET + (usable * i) / (count - 1)));
}

// Gold stars for a chapter: one per third of its lessons finished.
function goldStars(done: number, total: number): number {
  if (total === 0) return 0;
  if (done >= total) return 3;
  return Math.min(2, Math.floor((3 * done) / total));
}

// Pedestal art box, in its own units: (0, 0) is the middle of the pedestal's
// top (where the explorer stands); the path point sits at PED_ANCHOR_Y, the
// ground line under the stone.
const PED_VIEW = { x: -90, y: -138, w: 180, h: 238 };
const PED_ANCHOR_Y = 72;
// Width of a pedestal box on the map, in map pixels.
const PED_MAP_W = 195;

const ART = {
  pedestal: "/journey/pedestal.webp", // 460 × 311
  starGrey: "/journey/star-grey.webp", // 200 × 197
  starGold: "/journey/star-gold.webp",
  explorer: "/journey/explorer.webp", // 219 × 420
  sign: "/journey/sign-start.webp", // 300 × 407
  flag: "/journey/flag-end.webp", // 326 × 400
};

// Three stars stand in front of the base, the middle one a step forward.
const STARS: { x: number; y: number }[] = [
  { x: -50, y: 45 },
  { x: 0, y: 51 },
  { x: 50, y: 45 },
];
const STAR_W = 44;
const STAR_H = (STAR_W * 197) / 200;

function Pedestal({ gold, current }: { gold: number; current: boolean }) {
  const pedW = 160;
  const pedH = (pedW * 311) / 460;
  const expH = 134;
  const expW = (expH * 219) / 420;
  return (
    <svg
      viewBox={`${PED_VIEW.x} ${PED_VIEW.y} ${PED_VIEW.w} ${PED_VIEW.h}`}
      className="block h-auto w-full overflow-visible"
      aria-hidden="true"
    >
      {current && (
        <ellipse cx="0" cy="58" rx="88" ry="28" fill="#FDE68A" opacity="0.6" className="motion-safe:animate-pulse" />
      )}
      {/* top centre of the drawn pedestal is 260 px down its 960 px height */}
      <image href={ART.pedestal} x={-pedW / 2} y={-(260 / 960) * pedH} width={pedW} height={pedH} />
      {STARS.map((st, i) => (
        <image
          key={i}
          href={i < gold ? ART.starGold : ART.starGrey}
          x={st.x - STAR_W / 2}
          y={st.y}
          width={STAR_W}
          height={STAR_H}
        />
      ))}
      {current && <image href={ART.explorer} x={-expW / 2} y={2 - expH} width={expW} height={expH} />}
    </svg>
  );
}

// Map-pixel position → % of the map, plus a pixel width scaled with the map.
const at = (x: number, y: number) => ({ left: `${(x / MAP.w) * 100}%`, top: `${(y / MAP.h) * 100}%` });
const mapWidthPct = (px: number) => `${(px / MAP.w) * 100}%`;

export function JourneyMap({
  chapters,
  completed,
  onSelectChapter,
  children,
}: {
  chapters: Chapter[];
  completed: Record<string, true>;
  onSelectChapter: (chapterIndex: number) => void;
  /** Overlay drawn on top of the map (title, progress); stays put while the map scrolls. */
  children?: ReactNode;
}) {
  const points = placePedestals(chapters.length);

  const stats = chapters.map((ch) => {
    const done = ch.lessons.filter((l) => completed[l.id]).length;
    return { done, total: ch.lessons.length };
  });
  // The explorer stands on the first chapter with lessons left; when every
  // chapter is finished, on the last one.
  const firstOpen = stats.findIndex((s) => s.total > 0 && s.done < s.total);
  const explorerIdx = firstOpen >= 0 ? firstOpen : chapters.length - 1;

  // The map fills its box like a cover photo. When that would cut off much of
  // the map (phones held upright) it scrolls sideways instead.
  const boxRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      setBox({ w, h });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  let canvas: { w: number; h: number; left: number; top: number; scroll: boolean; scale: number } | null = null;
  if (box && box.w > 0 && box.h > 0) {
    const scale = Math.max(box.w / MAP.w, box.h / MAP.h);
    const w = MAP.w * scale;
    const h = MAP.h * scale;
    // Crop like a cover photo, centred on the path. Only when the path itself
    // is wider than the screen (phones held upright) does the map scroll.
    const scroll = (KEEP_MAX_X - KEEP_MIN_X) * scale > box.w;
    const centred = box.w / 2 - ((KEEP_MIN_X + KEEP_MAX_X) / 2) * scale;
    const left = scroll ? 0 : Math.min(0, Math.max(box.w - w, centred));
    canvas = { w, h, scroll, scale, left, top: (box.h - h) / 2 };
  }

  // On a scrolling map, start with the explorer's pedestal in view.
  const centredRef = useRef(false);
  const focusX = points[explorerIdx]?.[0];
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !canvas?.scroll || centredRef.current || focusX === undefined) return;
    centredRef.current = true;
    el.scrollLeft = focusX * canvas.scale - el.clientWidth / 2;
  }, [canvas?.scroll, canvas?.scale, focusX]);

  const start = ROUTE[0][0];
  const lastStretch = ROUTE[ROUTE.length - 1];
  const end = lastStretch[lastStretch.length - 1];

  return (
    <div ref={boxRef} className="relative h-full w-full overflow-hidden bg-[#2b2350]">
      <div
        ref={scrollerRef}
        className={`h-full w-full ${canvas?.scroll ? "overflow-x-auto overflow-y-hidden" : "overflow-hidden"}`}
      >
        <div
          className="relative"
          style={
            canvas
              ? { width: canvas.w, height: canvas.h, marginLeft: canvas.left, marginTop: canvas.top }
              : { width: "100%", height: "100%" }
          }
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={MAP.src}
            srcSet={MAP.srcSet}
            sizes={canvas ? `${Math.ceil(canvas.w)}px` : "100vw"}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full select-none object-cover"
          />

          {/* Start sign, by the first pedestal */}
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
            style={{ ...at(start[0] - 115, start[1] + 15), width: mapWidthPct(150) }}
            aria-hidden="true"
          >
            <svg viewBox="0 0 300 407" className="block h-auto w-full">
              <image href={ART.sign} x="0" y="0" width="300" height="407" />
              <text x="150" y="140" textAnchor="middle" fontSize="64" fontWeight="700" fill="#5A3714">
                เริ่มต้น
              </text>
            </svg>
          </div>

          {/* Goal flag, beside the last pedestal */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ART.flag}
            alt=""
            draggable={false}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full select-none"
            style={{ ...at(end[0] - 100, end[1] + 15), width: mapWidthPct(140) }}
          />

          {/* Pedestals */}
          {chapters.map((ch, i) => {
            const [x, y] = points[i];
            const { done, total } = stats[i];
            const empty = total === 0;
            const isCurrent = i === explorerIdx;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onSelectChapter(i)}
                disabled={empty}
                aria-label={`${ch.title} — เรียนแล้ว ${done} จาก ${total} บทเรียน`}
                className={`group absolute focus-visible:outline-none disabled:cursor-not-allowed ${
                  isCurrent ? "z-20" : "z-10"
                } ${empty ? "opacity-55" : ""}`}
                style={{
                  ...at(x, y),
                  width: mapWidthPct(PED_MAP_W),
                  transform: `translate(-50%, -${((PED_ANCHOR_Y - PED_VIEW.y) / PED_VIEW.h) * 100}%)`,
                }}
              >
                <span className="block rounded-full transition-transform duration-200 group-hover:-translate-y-1 group-hover:scale-105 group-focus-visible:ring-4 group-focus-visible:ring-gold-300">
                  <Pedestal gold={goldStars(done, total)} current={isCurrent && !empty} />
                </span>
                <span className="absolute left-1/2 top-full mt-1 w-32 -translate-x-1/2 rounded-xl border border-white/80 bg-white/85 px-2.5 py-1.5 text-center shadow-md shadow-black/20 backdrop-blur-md sm:w-40">
                  <span className="line-clamp-2 block text-xs font-semibold leading-snug text-slate-900 sm:text-sm">
                    {ch.title}
                  </span>
                  {empty && <span className="mt-0.5 block text-[11px] text-slate-500">เร็ว ๆ นี้</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {children}
    </div>
  );
}
