"use client";
// Clouds that cover the page (the navbar stays usable) while a course's map loads, then part left and
// right to uncover it. Full length the first time each day, a quick version
// after that; a tap or key press skips it. Under prefers-reduced-motion the
// clouds stay put and the whole cover fades (globals.css, .map-cloud*).
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { preload } from "react-dom";
import { MAP_SRC } from "@/components/course/JourneyMap";
import { THEME } from "@/lib/theme";

/** loading = keep covering, ready = part, none = there is no map to show. */
export type MapStatus = "loading" | "ready" | "none";

const FULL = { hold: 1000, open: 1400 };
const QUICK = { hold: 200, open: 650 };
const FADE_MS = 250;
// A map that is still loading by now is shown anyway.
const MAX_WAIT_MS = 5000;

const SEEN_KEY = "map-clouds-day";
const today = () => new Date().toDateString();
function seenToday(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === today();
  } catch {
    return false;
  }
}
function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, today());
  } catch {
    // storage blocked: the full version just plays again
  }
}

// One side's clouds, mirrored for the other side. y = centre in % of the
// height, over = how far past the middle of the screen it reaches (% of its own
// width), size = width relative to --cloud-w, lag = share of the opening it
// waits before moving. Far clouds are darker, start later and sit behind.
type Cloud = { art: 0 | 1 | 2; y: number; over: number; size: number; shade: number; lag: number };
const CLOUDS: Cloud[] = [
  { art: 1, y: 6, over: 38, size: 1, shade: 0.34, lag: 0.16 },
  { art: 0, y: 27, over: 30, size: 0.95, shade: 0.3, lag: 0.2 },
  { art: 1, y: 47, over: 34, size: 1.05, shade: 0.34, lag: 0.18 },
  { art: 0, y: 68, over: 40, size: 1, shade: 0.3, lag: 0.2 },
  { art: 1, y: 92, over: 30, size: 1.05, shade: 0.36, lag: 0.16 },
  { art: 0, y: 14, over: 14, size: 0.9, shade: 0.62, lag: 0.08 },
  { art: 1, y: 80, over: 20, size: 0.95, shade: 0.62, lag: 0.08 },
  { art: 2, y: 38, over: -38, size: 0.7, shade: 0.66, lag: 0.1 },
  { art: 1, y: 0, over: 10, size: 0.85, shade: 1, lag: 0 },
  { art: 2, y: 62, over: -48, size: 0.75, shade: 0.94, lag: 0.03 },
  { art: 1, y: 99, over: 16, size: 1, shade: 1, lag: 0 },
];

// The cream art dimmed for distance; the farthest layer turns night blue.
function shadeFilter(shade: number): string | undefined {
  if (shade >= 1) return undefined;
  return shade < 0.5 ? `hue-rotate(180deg) saturate(1.3) brightness(${shade})` : `brightness(${shade})`;
}

export function MapClouds({
  status,
  title,
  onOpen,
  onDone,
}: {
  status: MapStatus;
  title: string;
  /** The clouds start to part (or fade): the map may move into place. */
  onOpen: () => void;
  /** Nothing left on screen: unmount. */
  onDone: () => void;
}) {
  const [phase, setPhase] = useState<"cover" | "open" | "fade">("cover");
  const [openMs, setOpenMs] = useState(FULL.open);
  const startedAt = useRef<number | null>(null);

  // Start the map download now rather than after sign-in and lessons resolve.
  preload(MAP_SRC, { as: "image" });

  const leave = useCallback(
    (how: "open" | "fade") => {
      setPhase(how);
      onOpen();
    },
    [onOpen]
  );

  useEffect(() => {
    if (phase !== "cover") return;
    startedAt.current ??= performance.now();
    const pace = seenToday() ? QUICK : FULL;
    const until = status === "ready" ? pace.hold : status === "loading" ? MAX_WAIT_MS : 0;
    const t = setTimeout(
      () => {
        if (status === "none") return leave("fade");
        if (status === "ready") markSeen();
        setOpenMs(pace.open);
        leave("open");
      },
      Math.max(0, startedAt.current + until - performance.now())
    );
    return () => clearTimeout(t);
  }, [phase, status, leave]);

  useEffect(() => {
    if (phase === "cover") return;
    const t = setTimeout(onDone, phase === "open" ? openMs : FADE_MS);
    return () => clearTimeout(t);
  }, [phase, openMs, onDone]);

  // Only while covering: once they part, the clouds finish on their own.
  const skip = useCallback(() => {
    markSeen();
    leave("fade");
  }, [leave]);
  useEffect(() => {
    if (phase !== "cover") return;
    window.addEventListener("keydown", skip);
    return () => window.removeEventListener("keydown", skip);
  }, [phase, skip]);

  const { walk } = THEME.explorer;
  return (
    <div
      role="status"
      data-phase={phase}
      onClick={phase === "cover" ? skip : undefined}
      className={`map-clouds fixed inset-0 z-40 select-none overflow-hidden ${
        phase === "cover" ? "cursor-pointer" : "pointer-events-none"
      }`}
      style={{ "--open-ms": `${openMs}ms`, "--fade-ms": `${FADE_MS}ms` } as CSSProperties}
    >
      <div className="map-clouds-sky absolute inset-0" style={{ background: THEME.sky.page }} />
      <div aria-hidden="true">
        {CLOUDS.map((c, i) => {
          const art = THEME.clouds[c.art];
          return (["left", "right"] as const).map((side) => (
            <div
              key={`${i}-${side}`}
              className="map-cloud absolute"
              style={
                {
                  // The far side is nudged down so the two halves don't mirror exactly.
                  top: `${c.y + (side === "right" ? 4 : 0)}%`,
                  [side === "left" ? "right" : "left"]: "50%",
                  width: `calc(var(--cloud-w) * ${c.size})`,
                  "--rest": `${side === "left" ? c.over : -c.over}%`,
                  "--away": side === "left" ? "-90vw" : "90vw",
                  "--lag": c.lag,
                } as CSSProperties
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={art.src}
                alt=""
                width={art.w}
                height={art.h}
                draggable={false}
                className="block h-auto w-full [image-rendering:pixelated]"
                style={{
                  filter: shadeFilter(c.shade),
                  transform: side === "right" ? "scaleX(-1)" : undefined,
                }}
              />
            </div>
          ));
        })}
      </div>
      <div className="map-clouds-title absolute inset-x-0 top-1/2 flex -translate-y-1/2 flex-col items-center gap-4 px-8 text-center">
        <div className="relative h-24 w-[60px] overflow-hidden" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={walk.src}
            alt=""
            draggable={false}
            className="theme-walk-fluid h-full max-w-none"
            style={{ width: `${walk.frames * 100}%` }}
          />
        </div>
        <p className="max-w-xl text-balance text-xl font-bold text-night-ink [text-shadow:0_2px_12px_rgb(0_0_0/0.8)] sm:text-2xl">
          {title || "กำลังเปิดแผนที่"}
        </p>
      </div>
    </div>
  );
}

// True while an exercises page is on screen: going back to the map from there
// is a step inside the course, so the clouds stay away.
let exercisesOnScreen = 0;
export const cameFromExercises = () => exercisesOnScreen > 0;
export function useMarkExercisesOnScreen() {
  useEffect(() => {
    exercisesOnScreen += 1;
    return () => {
      exercisesOnScreen -= 1;
    };
  }, []);
}
