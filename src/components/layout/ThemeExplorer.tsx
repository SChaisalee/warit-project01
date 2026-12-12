import { THEME } from "@/lib/theme";

type Pose = "wave" | "read" | "cheer" | "lost";

// The theme's explorer in one of its poses, for empty states, the 404 page and
// payment success. Decorative only (the heading next to it says what's up).
export function ThemeExplorer({ pose, className = "h-28" }: { pose: Pose; className?: string }) {
  const art = THEME.explorer[pose];
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={art.src}
      alt=""
      width={art.w}
      height={art.h}
      draggable={false}
      className={`mx-auto w-auto select-none ${className}`}
    />
  );
}
