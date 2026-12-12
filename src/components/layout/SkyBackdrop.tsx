"use client";

import { usePathname } from "next/navigation";
import { THEME } from "@/lib/theme";

// Page background (from the theme) plus a few clouds drifting across the top.
// The home hero paints its own night sky and clouds, so no clouds there.
export function SkyBackdrop() {
  const pathname = usePathname();
  const home = pathname === "/";
  return (
    <>
      <div
        className="pointer-events-none absolute inset-0 -z-20"
        style={{ background: THEME.sky.page }}
        aria-hidden="true"
      />
      {!home && (
        <svg
          viewBox="0 0 1600 420"
          preserveAspectRatio="xMidYMin slice"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] w-full [mask-image:linear-gradient(to_bottom,black_55%,transparent)]"
          aria-hidden="true"
        >
          <CloudImage i={0} x={240} y={150} w={210} duration={80} delay={-30} opacity={0.95} />
          <CloudImage i={2} x={1000} y={90} w={150} duration={100} delay={-70} opacity={0.85} />
        </svg>
      )}
    </>
  );
}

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
