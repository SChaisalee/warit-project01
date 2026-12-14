"use client";

import { useEffect, useRef } from "react";
import { THEME } from "@/lib/theme";

// How fast the clouds follow the page scroll (1 = with the content, 0 =
// pinned). Below 1 they read as farther away than the page.
const CLOUD_PARALLAX = 0.4;

// Page background (the theme's night sky) plus a sky layer on the screen:
// twinkling stars pinned in place, and dim clouds drifting across that also
// slide up as the page scrolls (parallax), so the whole page, however long,
// scrolls over the same night sky. The cloud layer is two screens tall with
// the clouds drawn twice, so it wraps round seamlessly. On the home page the
// hero paints its own sky over it; this one shows below the hero.
export function SkyBackdrop() {
  const cloudsRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = cloudsRef.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const update = () => {
      frame = 0;
      if (reduce.matches) {
        el.style.transform = "";
        return;
      }
      // One copy of the clouds is 900 viewBox units tall; "slice" scales the
      // viewBox by whichever side needs more, so measure it.
      const r = el.getBoundingClientRect();
      const period = 900 * Math.max(r.width / 1600, r.height / 1800);
      const offset = period > 0 ? (window.scrollY * CLOUD_PARALLAX) % period : 0;
      el.style.transform = `translate3d(0, ${-offset}px, 0)`;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    reduce.addEventListener("change", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reduce.removeEventListener("change", schedule);
    };
  }, []);

  return (
    <>
      <div
        className="pointer-events-none absolute inset-0 -z-20"
        style={{ background: THEME.sky.page }}
        aria-hidden="true"
      />
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none fixed inset-0 -z-10 h-lvh w-full"
        aria-hidden="true"
      >
        <SkyStars rows={900} />
      </svg>
      <div className="pointer-events-none fixed inset-0 -z-10 h-lvh overflow-hidden" aria-hidden="true">
        <svg
          ref={cloudsRef}
          viewBox="0 0 1600 1800"
          preserveAspectRatio="xMidYMin slice"
          className="absolute inset-x-0 top-0 h-[200lvh] w-full overflow-visible will-change-transform"
        >
          <SkyClouds />
          <g transform="translate(0 900)">
            <SkyClouds />
          </g>
        </svg>
      </div>
    </>
  );
}

// Clouds spread down the screen; negative delays put them mid-drift on load.
const SKY_CLOUDS = [
  { i: 0, x: 0, y: 140, w: 220, duration: 95, delay: -20, opacity: 0.5 },
  { i: 2, x: 0, y: 330, w: 150, duration: 120, delay: -75, opacity: 0.35 },
  { i: 1, x: 0, y: 520, w: 260, duration: 140, delay: -40, opacity: 0.4 },
  { i: 0, x: 0, y: 700, w: 170, duration: 110, delay: -95, opacity: 0.3 },
  { i: 2, x: 0, y: 820, w: 200, duration: 130, delay: -10, opacity: 0.35 },
];

// The page sky's clouds, for a 1600x900 viewBox (also on the auth panel).
export function SkyClouds() {
  return SKY_CLOUDS.map((c, i) => <CloudImage key={i} {...c} />);
}

// Twinkling stars for a 1600-wide viewBox, filling its top `rows` units.
// Fixed positions (no randomness at render), spread past the viewBox sides
// for wide screens.
export function SkyStars({ rows = 350 }: { rows?: number }) {
  return STARS.filter((st) => st.y < rows).map((st, i) => (
    <rect key={i} x={st.x} y={st.y} width={st.s} height={st.s} fill="#f3ecd9" className="theme-twinkle" style={{ animationDelay: `${st.delay}s` }} />
  ));
}

const STARS = Array.from({ length: 110 }, (_, i) => ({
  x: ((i * 467 + 113) % 2600) - 500,
  y: 20 + ((i * 271 + 59) % 860),
  s: i % 5 === 0 ? 3 : 2,
  delay: -((i * 0.73) % 4),
}));

// One theme cloud drifting left to right (atlas-cloud keyframes, viewBox units).
export function CloudImage({
  i,
  x,
  y,
  w,
  duration,
  delay = 0,
  opacity = 1,
}: {
  i: number;
  x: number;
  y: number;
  w: number;
  duration: number;
  delay?: number;
  opacity?: number;
}) {
  const c = THEME.clouds[i % THEME.clouds.length];
  const h = (w * c.h) / c.w;
  return (
    <g className="atlas-cloud" style={{ animationDuration: `${duration}s`, animationDelay: `${delay}s` }} opacity={opacity}>
      <image href={c.src} x={x - w / 2} y={y - h / 2} width={w} height={h} />
    </g>
  );
}
