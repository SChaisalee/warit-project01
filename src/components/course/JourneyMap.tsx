"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Chapter } from "@/lib/lessons";

// Journey map shown when a student opens a course: a pixel-art map with a
// white pedestal per chapter, in study order: below the cell (centre) ->
// forest (bottom right) -> by the nerve cell (left) -> under the mushroom
// forest (top left) -> exercises by the skull (right). Three stars in front
// of each pedestal turn gold as the chapter's lessons are finished (one per
// third). The explorer stands on the chapter in progress; a name sign hangs
// under every pedestal.
//
// Art lives in /public/journey. The map is a 2x upscale drawn smoothly; the
// sprites are pixel art stored at 8x their native grid (nearest-neighbour),
// so both stay sharp at any size.

// Map coordinates (SPOTS etc.) are in the original 1226x688 art; the file
// itself is a 2x upscale (2452x1376) drawn smoothly so it stays sharp.
export const MAP_SRC = "/journey/map-hd.webp";
const MAP = { w: 1226, h: 688, src: MAP_SRC };

// Pedestal spots (map px), in study order, on the dots the owner marked. All
// of them always show a pedestal: chapters fill them from the start, and the
// rest wait as "coming soon".
const SPOTS: [number, number][] = [
  [499, 468], // B: below the cell (start)
  [771, 515], // D: forest, bottom right (clear of the progress card)
  [240, 577], // E: by the nerve cell, left
  [223, 365], // A: under the mushroom forest
  [1052, 369], // C: by the skull, right (exercises)
];

// What each spot's part of the map is drawn for (the biology course's four
// chapters, then the exercises stop, in order); its sign shows this. The
// exercises sign has no chapter number. A course with more chapters than
// spots gets its own chapter titles instead, since its pedestals no longer
// sit on these spots.
const SPOT_NAMES = ["บทนำ เซลล์ พันธุศาสตร์", "พืช", "ระบบร่างกาย", "อนุกรมวิธาน", "แบบฝึกหัด"];
const EXERCISES_SPOT = SPOT_NAMES.length - 1;

/** The exercises pedestal exists while the chapters leave its spot free. */
export function exercisesOnMap(chapterCount: number): boolean {
  return chapterCount <= EXERCISES_SPOT;
}

// A course with more chapters than spots spreads them evenly along this
// line, which visits the spots in the same order.
const ROUTE: [number, number][] = SPOTS;

const segLen = (a: [number, number], b: [number, number]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const ROUTE_LEN = ROUTE.slice(1).reduce((s, p, i) => s + segLen(ROUTE[i], p), 0);

// Point at distance d along the route.
function pointAt(d: number): [number, number] {
  let rest = d;
  for (let i = 1; i < ROUTE.length; i++) {
    const l = segLen(ROUTE[i - 1], ROUTE[i]);
    if (rest <= l) {
      const t = l === 0 ? 0 : rest / l;
      const [ax, ay] = ROUTE[i - 1];
      const [bx, by] = ROUTE[i];
      return [ax + (bx - ax) * t, ay + (by - ay) * t];
    }
    rest -= l;
  }
  return ROUTE[ROUTE.length - 1];
}

function placePedestals(count: number): [number, number][] {
  if (count <= 0) return [];
  if (count <= SPOTS.length) return SPOTS;
  return Array.from({ length: count }, (_, i) => pointAt((ROUTE_LEN * i) / (count - 1)));
}

// Horizontal span (map px) that must stay on screen: the pedestals plus the
// start sign beside the first one. The map is cropped around it, never into it.
const ROUTE_XS = [...ROUTE, ...SPOTS].map(([x]) => x);
const KEEP_MIN_X = Math.min(...ROUTE_XS) - 60;
const KEEP_MAX_X = Math.max(...ROUTE_XS) + 60;
// Vertical span to keep: from the top of an explorer on the highest pedestal
// to the stars under the lowest one. On wide screens the map is cropped top
// and bottom; the crop slides so this span stays in view.
const ROUTE_YS = SPOTS.map(([, y]) => y);
const KEEP_MIN_Y = Math.min(...ROUTE_YS) - 90;
const KEEP_MAX_Y = Math.max(...ROUTE_YS) + 30;

// Gold stars for a chapter: one per third of its lessons finished.
function goldStars(done: number, total: number): number {
  if (total === 0) return 0;
  if (done >= total) return 3;
  return Math.min(2, Math.floor((3 * done) / total));
}

// Sprites, with their native pixel-grid size (the files are 8x that).
const ART = {
  pedestal: { src: "/journey/px-pedestal.webp", w: 52, h: 36 },
  starGold: { src: "/journey/px-star-gold.webp", w: 24, h: 24 },
  starGrey: { src: "/journey/px-star-grey.webp", w: 24, h: 24 },
  explorer: { src: "/journey/px-explorer.webp", w: 27, h: 39 },
  sign: { src: "/journey/px-sign-start.webp", w: 48, h: 58 },
};

// Pedestal box, in pedestal pixels: (0, 0) is the middle of the stone's top
// (row 9 of the sprite, where the explorer stands); the map spot sits at
// PED_ANCHOR_Y, the ground under the stone (row 31).
const PED_VIEW = { x: -27, y: -38, w: 54, h: 66 };
const PED_ANCHOR_Y = 22;
const PED_TOP_ROW = 9;
// Width of a pedestal box on the map, in map pixels.
const PED_MAP_W = 76;

// Three stars stand on the front of the base, the middle one a step forward.
// Drawn at half their grid so all three fit across the stone.
const STAR_SIZE = 12;
const STARS: { x: number; y: number }[] = [
  { x: -15, y: 12 },
  { x: 0, y: 14 },
  { x: 15, y: 12 },
];
// Explorer's feet: column 14, row 37 of the sprite.
const EXPLORER_FEET = { x: 14, y: 37 };

function Pedestal({ gold, current }: { gold: number; current: boolean }) {
  return (
    <svg
      viewBox={`${PED_VIEW.x} ${PED_VIEW.y} ${PED_VIEW.w} ${PED_VIEW.h}`}
      className="block h-auto w-full overflow-visible"
      aria-hidden="true"
    >
      {current && (
        <ellipse cx="0" cy={PED_ANCHOR_Y - 2} rx="30" ry="9" fill="#FDE68A" opacity="0.45" className="motion-safe:animate-pulse" />
      )}
      <image
        href={ART.pedestal.src}
        x={-ART.pedestal.w / 2}
        y={-PED_TOP_ROW}
        width={ART.pedestal.w}
        height={ART.pedestal.h}
      />
      {STARS.map((st, i) => (
        <image
          key={i}
          href={i < gold ? ART.starGold.src : ART.starGrey.src}
          x={st.x - STAR_SIZE / 2}
          y={st.y}
          width={STAR_SIZE}
          height={STAR_SIZE}
        />
      ))}
      {current && (
        <image
          href={ART.explorer.src}
          x={-EXPLORER_FEET.x}
          y={1 - EXPLORER_FEET.y}
          width={ART.explorer.w}
          height={ART.explorer.h}
        />
      )}
    </svg>
  );
}

// Bobbing gold pixel arrow over the explorer: "study this one next".
function NextArrow() {
  return (
    <span className="atlas-bob pointer-events-none absolute bottom-full left-1/2 mb-1 flex flex-col items-center" aria-hidden="true">
      <span className="mb-0.5 whitespace-nowrap rounded-full bg-gold-300 px-2 py-0.5 text-[11px] font-bold text-gold-900 shadow-[0_2px_0_#7a5a12]">
        เรียนต่อ
      </span>
      <svg viewBox="0 0 7 5" className="h-3.5 w-5 [image-rendering:pixelated] drop-shadow-[0_2px_0_#7a5a12]" shapeRendering="crispEdges">
        <path d="M0 0h7v1H6v1H5v1H4v1H3V3H2V2H1V1H0z" fill="#FCD34D" />
      </svg>
    </span>
  );
}

// Wooden name sign under a pedestal: chapter number and title. Gold on the
// chapter to study next, a green tick once finished, plain wood otherwise.
function ChapterSign({
  n,
  title,
  state,
}: {
  n: number | null;
  title: string | null;
  state: "done" | "next" | "open" | "soon";
}) {
  const showTop = n !== null || state === "done" || (state === "soon" && title);
  const tone =
    state === "next"
      ? "border-[#7a5a12] bg-gold-300 text-gold-900 shadow-[0_2px_0_#7a5a12,0_0_14px_rgba(252,211,77,0.55)]"
      : state === "soon"
        ? "border-[#5b4a3a] bg-[#d9ccb4] text-[#5b4a3a] shadow-[0_2px_0_#3b2f24]"
        : "border-[#6b4423] bg-[#f4e4c1] text-[#3b2410] shadow-[0_2px_0_#3b2410]";
  return (
    <span
      className={`pointer-events-none absolute left-1/2 top-full mt-0.5 flex w-max max-w-[10rem] -translate-x-1/2 flex-col items-center rounded-md border-2 px-2 py-0.5 text-center leading-tight ${tone}`}
    >
      {showTop && (
        <span className="flex items-center gap-1 text-[10px] font-semibold opacity-80">
          {state === "done" && (
            <span className="flex h-3 w-3 items-center justify-center rounded-full bg-emerald-600 text-[8px] text-white">✓</span>
          )}
          {n !== null && `บทที่ ${n}`}
          {state === "soon" && title && (
            <span className="font-normal">{n !== null ? "· เร็ว ๆ นี้" : "เร็ว ๆ นี้"}</span>
          )}
        </span>
      )}
      <span className="line-clamp-2 text-[11px] font-bold sm:text-xs">{title ?? "เร็ว ๆ นี้"}</span>
    </span>
  );
}

// Map-pixel position → % of the map, plus a pixel width scaled with the map.
const at = (x: number, y: number) => ({ left: `${(x / MAP.w) * 100}%`, top: `${(y / MAP.h) * 100}%` });
const mapWidthPct = (px: number) => `${(px / MAP.w) * 100}%`;
// Map pixels per sprite pixel, so every sprite shares the pedestal's scale.
const SPRITE_TO_MAP = PED_MAP_W / PED_VIEW.w;

export function JourneyMap({
  chapters,
  completed,
  currentIdx,
  onSelectChapter,
  exercises,
  onSelectExercises,
  onReady,
  zoomed = false,
  children,
}: {
  chapters: Chapter[];
  completed: Record<string, true>;
  /** Chapter to continue with, where the explorer stands; -1 = all finished. */
  currentIdx: number;
  onSelectChapter: (chapterIndex: number) => void;
  /** Published exercise sets, and how many the student has submitted. */
  exercises?: { sets: number; done: number } | null;
  onSelectExercises?: () => void;
  /** The map picture is loaded and ready to paint (or failed to load). */
  onReady?: () => void;
  /** Held slightly zoomed in; settles to normal size when this turns false. */
  zoomed?: boolean;
  /** Overlay drawn on top of the map (title, progress); stays put while the map scrolls. */
  children?: ReactNode;
}) {
  // One pedestal per spot; spots past the last chapter are placeholders.
  const points = placePedestals(Math.max(chapters.length, 1));
  const onSpots = points.length <= SPOTS.length;

  const stats = chapters.map((ch) => {
    const done = ch.lessons.filter((l) => completed[l.id]).length;
    return { done, total: ch.lessons.length };
  });
  // When every chapter is finished the explorer stands on the last one.
  const explorerIdx = currentIdx >= 0 ? currentIdx : chapters.length - 1;

  // The map fills its box like a cover photo. When that would cut off much of
  // the map (phones held upright) it scrolls sideways instead.
  const boxRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    let active = true;
    const done = () => {
      if (active) onReady?.();
    };
    imgRef.current?.decode().then(done, done);
    return () => {
      active = false;
    };
  }, [onReady]);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  // Pedestal with no lessons yet that was just clicked: shows a "coming soon" bubble.
  const [soonIdx, setSoonIdx] = useState<number | null>(null);
  useEffect(() => {
    if (soonIdx === null) return;
    const t = setTimeout(() => setSoonIdx(null), 1800);
    return () => clearTimeout(t);
  }, [soonIdx]);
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
    const centredY = box.h / 2 - ((KEEP_MIN_Y + KEEP_MAX_Y) / 2) * scale;
    const top = Math.min(0, Math.max(box.h - h, centredY));
    canvas = { w, h, scroll, scale, left, top };
  }

  // On a scrolling map, start with the explorer's pedestal in view. Again when
  // the explorer moves: the chapters and progress load after the first paint.
  const centredRef = useRef<number | null>(null);
  const focusX = points[explorerIdx]?.[0];
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !canvas?.scroll || focusX === undefined || centredRef.current === focusX) return;
    centredRef.current = focusX;
    el.scrollLeft = focusX * canvas.scale - el.clientWidth / 2;
  }, [canvas?.scroll, canvas?.scale, focusX]);

  // The start sign stands beside the first pedestal.
  const start = points[0] ?? ROUTE[0];

  return (
    <div ref={boxRef} className="relative h-full w-full overflow-hidden bg-[#14161f]">
      <div
        ref={scrollerRef}
        className={`h-full w-full transition-transform duration-[1600ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
          zoomed ? "scale-[1.12] motion-reduce:scale-100" : ""
        } ${canvas?.scroll ? "overflow-x-auto overflow-y-hidden" : "overflow-hidden"}`}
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
            ref={imgRef}
            src={MAP.src}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full select-none object-cover"
          />

          {/* Start sign, beside the first pedestal */}
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
            style={{ ...at(start[0] - 62, start[1] + 6), width: mapWidthPct(ART.sign.w * SPRITE_TO_MAP) }}
            aria-hidden="true"
          >
            <svg viewBox={`0 0 ${ART.sign.w} ${ART.sign.h}`} className="block h-auto w-full">
              <image href={ART.sign.src} x="0" y="0" width={ART.sign.w} height={ART.sign.h} />
              <text x="24" y="20.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="#3b2410">
                เริ่มต้น
              </text>
            </svg>
          </div>

          {/* Pedestals */}
          {points.map(([x, y], i) => {
            // The skull spot is the exercises stop, not a chapter, while the
            // chapters leave it free.
            const isExercises = onSpots && i === EXERCISES_SPOT && exercisesOnMap(chapters.length);
            const ch = isExercises ? undefined : chapters[i];
            const { done, total } = isExercises
              ? { done: exercises?.done ?? 0, total: exercises?.sets ?? 0 }
              : (stats[i] ?? { done: 0, total: 0 });
            const empty = isExercises ? total === 0 : !ch || total === 0;
            const isCurrent = !!ch && i === explorerIdx;
            const state = empty ? "soon" : done >= total ? "done" : isCurrent ? "next" : "open";
            const label = isExercises
              ? empty
                ? "แบบฝึกหัด — เร็ว ๆ นี้"
                : `แบบฝึกหัด — ทำแล้ว ${done} จาก ${total} ชุด`
              : ch && !empty
                ? `${ch.title} — เรียนแล้ว ${done} จาก ${total} บทเรียน`
                : "เร็ว ๆ นี้";
            return (
              <button
                key={isExercises ? "exercises" : (ch?.id ?? `soon-${i}`)}
                type="button"
                onClick={() =>
                  empty ? setSoonIdx(i) : isExercises ? onSelectExercises?.() : onSelectChapter(i)
                }
                aria-label={label}
                title={isExercises ? "แบบฝึกหัด" : ch && !empty ? ch.title : "เร็ว ๆ นี้"}
                className={`group absolute focus-visible:outline-none ${
                  isCurrent || soonIdx === i ? "z-20" : "z-10"
                }`}
                style={{
                  ...at(x, y),
                  width: mapWidthPct(PED_MAP_W),
                  transform: `translate(-50%, -${((PED_ANCHOR_Y - PED_VIEW.y) / PED_VIEW.h) * 100}%)`,
                }}
              >
                <span className="block rounded-full transition-transform duration-200 group-hover:-translate-y-1 group-hover:scale-105 group-focus-visible:ring-4 group-focus-visible:ring-gold-300">
                  <Pedestal gold={goldStars(done, total)} current={isCurrent && !empty} />
                </span>
                <ChapterSign
                  n={onSpots && i === EXERCISES_SPOT ? null : i + 1}
                  title={onSpots ? SPOT_NAMES[i] : empty || !ch ? null : ch.title}
                  state={state}
                />
                {state === "next" && soonIdx !== i && <NextArrow />}
                {soonIdx === i && (
                  <span
                    role="status"
                    className="pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-brand-800 shadow-md"
                  >
                    เร็ว ๆ นี้
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      {children}
    </div>
  );
}
