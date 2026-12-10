"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Chapter } from "@/lib/lessons";

// Journey map shown when a student opens a course. Every chapter gets a white
// pedestal along the river path in study order (start = the skull, right;
// end = the mushroom forest, top-left). Three stars in front of each pedestal
// turn gold as the chapter's lessons are finished (one per third). The
// explorer stands on the chapter in progress. No chapter numbers: the start
// sign and the goal flag show the direction.
//
// Art pieces (cut out, WebP) live in /public/journey. The map is the user's
// Map.svg rendered at 2x to WebP (the SVG itself is 28 MB, too heavy to ship).

const MAP = {
  w: 3344,
  h: 1882,
  src: "/journey/map-dark-3344.webp",
  srcSet: "/journey/map-dark-1600.webp 1600w, /journey/map-dark-3344.webp 3344w",
};

// Centre line of the river path, in map-image pixels, in study order: from the
// skull, west past the forest, over the top of the cell, then up the winding
// stream into the mushroom forest.
const ROUTE: [number, number][][] = [
  [
    [2840, 1380], [2650, 1320], [2600, 1270], [2450, 1260], [2300, 1260], [2150, 1280],
    [2060, 1240], [2100, 1170], [2030, 1090], [1900, 1040], [1750, 980], [1660, 880],
    [1620, 740], [1480, 690], [1300, 700], [1120, 800], [960, 900], [860, 1020],
    [770, 1080], [630, 1030], [570, 980], [590, 920], [670, 870], [630, 820],
    [490, 790], [500, 750], [630, 700], [650, 640], [550, 590], [490, 510],
  ],
];

// Pedestal spots (map px), in study order, evenly spaced along the route. All
// of them always show a pedestal: chapters fill them from the start, and the
// rest wait as "coming soon". A course with more chapters than spots falls
// back to even spacing along the path.
const SPOTS: [number, number][] = [
  [2792, 1364], [2500, 1264], [2180, 1276], [2026, 1088], [1734, 962], [1560, 718],
  [1252, 726], [976, 890], [736, 1068], [646, 884], [542, 734], [520, 550],
];

// Keep the first and last pedestals this far (map px) in from the path ends.
const END_INSET = 30;

const segLen = (a: [number, number], b: [number, number]) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// Point at distance d along the whole route.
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

// Horizontal span (map px) that must stay on screen: the path plus the goal
// flag (left of the end) and start sign (right of the start). The map is
// cropped around it, never into it.
const ROUTE_XS = [...ROUTE.flat(), ...SPOTS].map(([x]) => x);
const KEEP_MIN_X = Math.min(...ROUTE_XS) - 240;
const KEEP_MAX_X = Math.max(...ROUTE_XS) + 300;

const ROUTE_LEN = ROUTE.reduce(
  (sum, stretch) => sum + stretch.slice(1).reduce((s, p, i) => s + segLen(stretch[i], p), 0),
  0,
);

function placePedestals(count: number): [number, number][] {
  if (count <= 0) return [];
  if (count <= SPOTS.length) return SPOTS;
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
const PED_MAP_W = 190;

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
  // One pedestal per spot; spots past the last chapter are placeholders.
  const points = placePedestals(Math.max(chapters.length, 1));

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

  // Sign beside the first pedestal, flag beside the last.
  const start = points[0] ?? ROUTE[0][0];
  const end = points[points.length - 1] ?? start;

  return (
    <div ref={boxRef} className="relative h-full w-full overflow-hidden bg-[#141414]">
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

          {/* Start sign, right of the first pedestal */}
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
            style={{ ...at(start[0] + 150, start[1] + 12), width: mapWidthPct(160) }}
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
            style={{ ...at(end[0] - 110, end[1] + 12), width: mapWidthPct(145) }}
          />

          {/* Pedestals */}
          {points.map(([x, y], i) => {
            const ch = chapters[i];
            const { done, total } = stats[i] ?? { done: 0, total: 0 };
            const empty = !ch || total === 0;
            const isCurrent = !!ch && i === explorerIdx;
            return (
              <button
                key={ch?.id ?? `soon-${i}`}
                type="button"
                onClick={() => onSelectChapter(i)}
                disabled={empty}
                aria-label={ch && !empty ? `${ch.title} — เรียนแล้ว ${done} จาก ${total} บทเรียน` : "เร็ว ๆ นี้"}
                title={ch && !empty ? ch.title : "เร็ว ๆ นี้"}
                className={`group absolute focus-visible:outline-none disabled:cursor-not-allowed ${
                  isCurrent ? "z-20" : "z-10"
                } ${empty ? "opacity-60" : ""}`}
                style={{
                  ...at(x, y),
                  width: mapWidthPct(PED_MAP_W),
                  transform: `translate(-50%, -${((PED_ANCHOR_Y - PED_VIEW.y) / PED_VIEW.h) * 100}%)`,
                }}
              >
                <span
                  className={`block rounded-full transition-transform duration-200 group-focus-visible:ring-4 group-focus-visible:ring-gold-300 ${
                    empty ? "" : "group-hover:-translate-y-1 group-hover:scale-105"
                  }`}
                >
                  <Pedestal gold={goldStars(done, total)} current={isCurrent && !empty} />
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
