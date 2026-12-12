import { THEME } from "@/lib/theme";

// The strip that closes every page above the footer (a forest edge in the
// current theme). It repeats sideways and its bottom band is the footer's
// colour (brand-900), so the page flows into the footer with no hard edge.
export function HillsDivider() {
  const s = THEME.forestStrip;
  return (
    <div
      className="relative -mb-px h-28 w-full bg-repeat-x sm:h-36"
      style={{ backgroundImage: `url(${s.src})`, backgroundSize: "auto 100%", backgroundPosition: "center bottom" }}
      aria-hidden="true"
    />
  );
}
