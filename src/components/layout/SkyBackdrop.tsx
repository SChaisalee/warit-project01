"use client";

import { usePathname } from "next/navigation";
import { Birds, Cloud } from "@/components/sections/atlas-art";

// Drifting clouds across the top of every page, matching the home hero's sky.
// The home page draws its own (with the planet), so this steps aside there.
export function SkyBackdrop() {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return (
    <svg
      viewBox="0 0 1600 420"
      preserveAspectRatio="xMidYMin slice"
      className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] w-full [mask-image:linear-gradient(to_bottom,black_55%,transparent)]"
      aria-hidden="true"
    >
      <g className="atlas-cloud" style={{ animationDuration: "80s", animationDelay: "-30s" }} opacity="0.9">
        <g transform="translate(260 170)">
          <Cloud w={200} />
        </g>
      </g>
      <g className="atlas-cloud" style={{ animationDuration: "100s", animationDelay: "-70s" }} opacity="0.75">
        <g transform="translate(1000 110)">
          <Cloud w={150} />
        </g>
      </g>
      <g className="atlas-cloud" style={{ animationDuration: "65s", animationDelay: "-15s" }}>
        <g transform="translate(500 90)">
          <Birds />
        </g>
      </g>
    </svg>
  );
}
