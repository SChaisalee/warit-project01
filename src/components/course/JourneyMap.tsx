"use client";

import { Check, Flag, Lock } from "lucide-react";
import type { Chapter } from "@/lib/lessons";

// Journey map shown when a student opens a course: one node per chapter,
// joined by arrows in study order. Clicking a node opens that chapter's next
// lesson. The background is a drawn map image (MAP_IMAGE) once it exists;
// until then a plain placeholder stands in.
//
// Coordinates live in a 1600 × 900 canvas (wider when there are more than
// three chapters), so a map image drawn at 16:9 lines up with the nodes.
// To place nodes on a real map, edit NODE_POSITIONS.

// Path of the map image in /public, e.g. "/learn-map/atlas.webp". null = placeholder.
const MAP_IMAGE: string | null = null;

const CANVAS_H = 900;
const BASE_W = 1600;

// Hand-placed spots for the first chapters on the 1600 × 900 map.
const NODE_POSITIONS: [number, number][] = [
  [260, 600],
  [800, 360],
  [1340, 600],
];

// Extra chapters (beyond the hand-placed spots) continue the zig-zag on a
// wider canvas so every chapter stays reachable.
const STEP_X = 540;

function layout(count: number): { width: number; points: [number, number][] } {
  if (count <= NODE_POSITIONS.length) {
    return { width: BASE_W, points: NODE_POSITIONS.slice(0, count) };
  }
  const points: [number, number][] = [...NODE_POSITIONS];
  for (let i = NODE_POSITIONS.length; i < count; i++) {
    const [px] = points[i - 1];
    points.push([px + STEP_X, i % 2 === 0 ? 600 : 360]);
  }
  const width = points[points.length - 1][0] + 260;
  return { width, points };
}

// Node circle radius in canvas units; arrows stop this far from each centre.
const NODE_R = 62;

// A gentle curve from a to b that starts and ends at the node rims.
function arrowPath([ax, ay]: [number, number], [bx, by]: [number, number]): string {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Bow the curve upward (perpendicular to a→b, on the sky side) so it never
  // runs under the label cards that hang below each node.
  let px = -uy;
  let py = ux;
  if (py > 0) {
    px = -px;
    py = -py;
  }
  const bow = 260;
  const cx = (ax + bx) / 2 + px * bow;
  const cy = (ay + by) / 2 + py * bow;
  // Start and end on the node rims, leaving along the curve's own direction.
  const gap = NODE_R + 22;
  const toward = (fx: number, fy: number, tx: number, ty: number, d: number) => {
    const l = Math.hypot(tx - fx, ty - fy) || 1;
    return [fx + ((tx - fx) / l) * d, fy + ((ty - fy) / l) * d];
  };
  const [sx, sy] = toward(ax, ay, cx, cy, gap);
  const [ex, ey] = toward(bx, by, cx, cy, gap + 10);
  return `M${sx.toFixed(1)} ${sy.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
}

type NodeState = "done" | "current" | "upcoming" | "empty";

export function JourneyMap({
  chapters,
  completed,
  onSelectChapter,
}: {
  chapters: Chapter[];
  completed: Record<string, true>;
  onSelectChapter: (chapterIndex: number) => void;
}) {
  const { width, points } = layout(chapters.length);

  const stats = chapters.map((ch) => {
    const done = ch.lessons.filter((l) => completed[l.id]).length;
    return { done, total: ch.lessons.length };
  });
  // The first chapter that still has lessons to finish is "current".
  const currentIdx = stats.findIndex((s) => s.total > 0 && s.done < s.total);
  const stateOf = (i: number): NodeState => {
    const s = stats[i];
    if (s.total === 0) return "empty";
    if (s.done === s.total) return "done";
    return i === currentIdx ? "current" : "upcoming";
  };

  const pct = (x: number, y: number) => ({ left: `${(x / width) * 100}%`, top: `${(y / CANVAS_H) * 100}%` });

  return (
    <div className="overflow-x-auto rounded-3xl border border-white/80 bg-white/40 shadow-lg shadow-brand-900/5 backdrop-blur-md">
      <div
        className="relative"
        style={{ width: `max(100%, ${Math.round(width / 2)}px)`, aspectRatio: `${width} / ${CANVAS_H}` }}
      >
        {/* Map background */}
        {MAP_IMAGE ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={MAP_IMAGE} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div
            className="absolute inset-0 bg-gradient-to-br from-sky-100 via-brand-50 to-gold-50"
            aria-hidden="true"
          >
            <div className="absolute inset-0 opacity-60 [background-image:linear-gradient(to_right,rgb(1_86_57/0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgb(1_86_57/0.08)_1px,transparent_1px)] [background-size:48px_48px]" />
            <span className="absolute bottom-3 right-4 rounded-full bg-white/70 px-3 py-1 text-xs text-slate-500">
              พื้นที่สำหรับภาพแผนที่
            </span>
          </div>
        )}

        {/* Arrows between nodes, in study order */}
        <svg
          viewBox={`0 0 ${width} ${CANVAS_H}`}
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <marker id="journey-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" fill="var(--color-brand-700)" />
            </marker>
          </defs>
          {points.slice(1).map((p, i) => (
            <path
              key={i}
              d={arrowPath(points[i], p)}
              fill="none"
              stroke="var(--color-brand-700)"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray="1 22"
              markerEnd="url(#journey-arrow)"
            />
          ))}
        </svg>

        {/* Nodes */}
        {chapters.map((ch, i) => {
          const [x, y] = points[i];
          const state = stateOf(i);
          const { done, total } = stats[i];
          return (
            <div key={ch.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={pct(x, y)}>
              <button
                type="button"
                onClick={() => onSelectChapter(i)}
                disabled={state === "empty"}
                aria-label={`บทที่ ${i + 1}: ${ch.title} — เรียนแล้ว ${done} จาก ${total} บทเรียน`}
                className="group relative flex flex-col items-center focus-visible:outline-none disabled:cursor-not-allowed"
              >
                <span className="relative flex h-14 w-14 items-center justify-center sm:h-16 sm:w-16">
                  {state === "current" && (
                    <span className="absolute inset-0 rounded-full bg-gold-400/60 motion-safe:animate-ping" />
                  )}
                  <span
                    className={`relative flex h-full w-full items-center justify-center rounded-full border-4 text-lg font-bold shadow-lg transition-transform group-hover:scale-110 group-focus-visible:ring-4 group-focus-visible:ring-brand-400 ${
                      state === "done"
                        ? "border-white bg-brand-600 text-white shadow-brand-900/20"
                        : state === "current"
                          ? "border-gold-400 bg-white text-brand-800 shadow-gold-700/30"
                          : state === "empty"
                            ? "border-white/80 bg-slate-200 text-slate-400"
                            : "border-white bg-white text-brand-700 shadow-brand-900/15"
                    }`}
                  >
                    {state === "done" ? (
                      <Check className="h-7 w-7" strokeWidth={3} />
                    ) : state === "empty" ? (
                      <Lock className="h-5 w-5" />
                    ) : (
                      i + 1
                    )}
                  </span>
                </span>

                <span className="mt-2 w-36 rounded-2xl border border-white/80 bg-white/85 px-3 py-2 text-center shadow-md shadow-brand-900/10 backdrop-blur-md sm:w-44">
                  <span className="flex items-center justify-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-brand-700">
                    {state === "current" && <Flag className="h-3 w-3 text-gold-600" />}
                    บทที่ {i + 1}
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-sm font-semibold leading-snug text-slate-900">
                    {ch.title}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {total === 0 ? "ยังไม่มีบทเรียน" : `เรียนแล้ว ${done}/${total}`}
                  </span>
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
