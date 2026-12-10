"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Chapter } from "@/lib/lessons";
import { Explorer } from "@/components/sections/atlas-art";

// Journey map shown when a student opens a course. The drawn map has a blue
// path; every chapter gets a white pedestal spaced evenly along that path in
// study order (start = the cell city, bottom-left; end = the purple forest).
// Three stars in front of each pedestal turn gold as the chapter's lessons are
// finished (one per third). The explorer stands on the chapter in progress.
// No chapter numbers: the start sign and the goal flag show the direction.
//
// Pedestal, stars, explorer, sign and flag are drawn in code for now; they
// will be swapped for the drawn art once it exists.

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

// Pedestal art box, in its own units. The path point sits at PED_ANCHOR_Y.
const PED_VIEW = { x: -80, y: -125, w: 160, h: 205 };
const PED_ANCHOR_Y = 50;
// Width of a pedestal on the map, in map pixels.
const PED_MAP_W = 215;

const STAR_POINTS = "0,-11 2.6,-3.6 10.5,-3.4 4.2,1.4 6.5,8.9 0,4.4 -6.5,8.9 -4.2,1.4 -10.5,-3.4 -2.6,-3.6";

function Pedestal({ gold, current }: { gold: number; current: boolean }) {
  const stars: [number, number][] = [
    [-32, 58],
    [0, 67],
    [32, 58],
  ];
  return (
    <svg
      viewBox={`${PED_VIEW.x} ${PED_VIEW.y} ${PED_VIEW.w} ${PED_VIEW.h}`}
      className="block h-auto w-full overflow-visible"
      aria-hidden="true"
    >
      {current && (
        <ellipse cx="0" cy="34" rx="68" ry="22" fill="#FDE68A" opacity="0.55" className="motion-safe:animate-pulse" />
      )}
      {/* body + top */}
      <path d="M-48,0 L-48,34 A48,13 0 0 0 48,34 L48,0 Z" fill="#FFFFFF" stroke="#3B3B46" strokeWidth="2.5" />
      <path d="M-48,4 L-48,34 A48,13 0 0 0 -22,45 L-22,10 Z" fill="#E7E8EE" />
      <ellipse cx="0" cy="0" rx="48" ry="13" fill="#FFFFFF" stroke="#3B3B46" strokeWidth="2.5" />
      <ellipse cx="0" cy="0" rx="36" ry="8.5" fill="none" stroke="#C9CBD4" strokeWidth="1.5" />
      {/* three stars in front of the base */}
      {stars.map(([x, y], i) => {
        const isGold = i < gold;
        return (
          <polygon
            key={i}
            points={STAR_POINTS}
            transform={`translate(${x} ${y}) scale(1.6)`}
            fill={isGold ? "#F7C548" : "#D3D5DC"}
            stroke={isGold ? "#8A5A00" : "#6B6F7B"}
            strokeWidth="1.3"
            strokeLinejoin="round"
            className="transition-colors duration-500"
          />
        );
      })}
      {current && (
        <g transform="translate(0 -2) scale(1.25)">
          <Explorer />
        </g>
      )}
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
            style={{ ...at(start[0] - 95, start[1] - 20), width: mapWidthPct(150) }}
            aria-hidden="true"
          >
            <svg viewBox="0 0 150 130" className="block h-auto w-full">
              <rect x="70" y="40" width="10" height="90" rx="3" fill="#8B5A2B" stroke="#3B2A1A" strokeWidth="2.5" />
              <rect x="8" y="14" width="134" height="48" rx="8" fill="#E9C48A" stroke="#3B2A1A" strokeWidth="3" />
              <text x="75" y="47" textAnchor="middle" fontSize="26" fontWeight="700" fill="#4A2E12">
                เริ่มต้น
              </text>
            </svg>
          </div>

          {/* Goal flag, beside the last pedestal */}
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
            style={{ ...at(end[0] - 95, end[1] + 10), width: mapWidthPct(110) }}
            aria-hidden="true"
          >
            <svg viewBox="0 0 110 170" className="block h-auto w-full">
              <ellipse cx="40" cy="162" rx="30" ry="8" fill="#3F5E2A" />
              <rect x="36" y="12" width="8" height="152" rx="3" fill="#8B5A2B" stroke="#3B2A1A" strokeWidth="2.5" />
              <path d="M44 16 L104 34 L44 58 Z" fill="#E0483E" stroke="#5A1612" strokeWidth="3" strokeLinejoin="round" />
              <polygon points={STAR_POINTS} transform="translate(64 37) scale(0.9)" fill="#F7C548" />
            </svg>
          </div>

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
