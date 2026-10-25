// Rolling hills that close the home page. The front layer is the footer's
// colour (brand-900), so the page flows into the footer with no hard edge.
export function HillsDivider() {
  return (
    <div className="relative -mb-px" aria-hidden="true">
      <svg viewBox="0 0 1600 220" preserveAspectRatio="none" className="block h-32 w-full sm:h-44">
        <path
          d="M0 120 C200 60 380 70 560 110 S920 170 1120 110 1460 60 1600 90 V220 H0 Z"
          fill="var(--color-brand-300)"
          opacity="0.7"
        />
        <path
          d="M0 160 C220 110 420 120 640 150 S1040 190 1260 140 1500 110 1600 130 V220 H0 Z"
          fill="var(--color-brand-500)"
        />
        {/* a few pine trees on the middle ridge */}
        <g fill="var(--color-brand-700)">
          <path d="M300 138 l12 -30 l12 30 z" />
          <path d="M322 142 l9 -22 l9 22 z" />
          <path d="M1180 146 l12 -32 l12 32 z" />
          <path d="M1204 150 l9 -24 l9 24 z" />
          <path d="M760 158 l10 -26 l10 26 z" />
        </g>
        <path
          d="M0 196 C260 160 520 170 800 190 S1340 210 1600 180 V220 H0 Z"
          fill="var(--color-brand-900)"
        />
      </svg>
    </div>
  );
}
