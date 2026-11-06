// Hand-built SVG illustration pieces for the ATLAS hero. All shapes are drawn
// around a local origin so callers just translate/scale them into place.

// Fluffy cloud with a shaded underside. Origin = bottom-centre.
export function Cloud({ w = 220 }: { w?: number }) {
  const s = w / 220;
  return (
    <g transform={`scale(${s})`}>
      <path
        d="M-110 0 C-118 -22 -96 -40 -74 -34 C-70 -62 -36 -72 -16 -54 C-6 -84 44 -86 56 -52 C78 -66 110 -48 104 -22 C122 -20 126 0 110 0 Z"
        fill="#FFFFFF"
      />
      {/* underside shade */}
      <path
        d="M-104 0 C-80 -12 -40 -10 -10 -14 C30 -18 70 -10 108 -2 L110 0 Z"
        fill="#D9EEF9"
      />
      {/* top-light puffs */}
      <path d="M-60 -40 C-50 -56 -30 -58 -20 -50" stroke="#FFFFFF" strokeWidth="6" fill="none" strokeLinecap="round" opacity="0.8" />
    </g>
  );
}

// Striped hot-air balloon in brand green + gold. Origin = basket bottom.
export function Balloon() {
  return (
    <g>
      <defs>
        <clipPath id="atlas-balloon-clip">
          <path d="M0 -150 C-46 -150 -62 -112 -58 -88 C-54 -62 -26 -44 -12 -30 L12 -30 C26 -44 54 -62 58 -88 C62 -112 46 -150 0 -150 Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#atlas-balloon-clip)">
        <rect x="-62" y="-152" width="124" height="124" fill="var(--color-brand-500)" />
        {[-44, -14, 16, 46].map((x, i) => (
          <path
            key={x}
            d={`M${x} -152 C${x - 10} -110 ${x - 6} -70 ${x * 0.3} -30 L${x * 0.3 + 12} -30 C${x + 6} -70 ${x + 4} -110 ${x + 16} -152 Z`}
            fill={i % 2 ? "var(--color-gold-400)" : "var(--color-brand-300)"}
          />
        ))}
        {/* sphere shading */}
        <ellipse cx="-22" cy="-118" rx="16" ry="22" fill="#FFFFFF" opacity="0.28" />
        <path d="M58 -150 V-28 H20 C40 -60 52 -100 40 -150 Z" fill="#000000" opacity="0.12" />
      </g>
      {/* ropes */}
      <g stroke="#7A5A3A" strokeWidth="1.5">
        <line x1="-11" y1="-30" x2="-9" y2="-14" />
        <line x1="11" y1="-30" x2="9" y2="-14" />
      </g>
      {/* basket */}
      <rect x="-11" y="-14" width="22" height="14" rx="2.5" fill="#B07A3C" />
      <path d="M-11 -9 H11 M-4 -14 V0 M4 -14 V0" stroke="#8A5A2A" strokeWidth="1.2" />
    </g>
  );
}

// A small flock of birds. Origin = centre of the flock.
export function Birds() {
  const bird = (x: number, y: number, s: number) => (
    <path
      key={`${x}-${y}`}
      d={`M${x - 9 * s} ${y} Q${x - 4 * s} ${y - 6 * s} ${x} ${y} Q${x + 4 * s} ${y - 6 * s} ${x + 9 * s} ${y}`}
      stroke="#2C4A5E"
      strokeWidth="2.2"
      fill="none"
      strokeLinecap="round"
    />
  );
  return <g>{[bird(0, 0, 1.2), bird(26, -12, 1), bird(44, 6, 0.85), bird(-22, 14, 0.8)]}</g>;
}

// ---- Surface decorations (origin = base centre) ----
const r1 = (v: number) => Math.round(v * 10) / 10;
const TRUNK = "#7A5232";
const LEAF_DARK = "#2E9A62";
const LEAF_MID = "#43B072";
const LEAF_LIGHT = "#74D08F";

// Conifer of three stacked tiers, each with a softly scalloped hem; the left
// half of every tier is sunlit. Base centre at (x, 0), height h.
function Conifer({ x, h }: { x: number; h: number }) {
  // [top, hem, half-width] per tier as fractions of h, drawn bottom-up so
  // the upper tiers overlap the lower ones.
  // Lower tiers are a shade darker, as if in the upper branches' shadow.
  const tiers: [number, number, number, string, string][] = [
    [0.62, 0.12, 0.4, "#28875A", "#3CA26B"],
    [0.84, 0.36, 0.31, LEAF_DARK, LEAF_MID],
    [1, 0.6, 0.21, "#36A86C", "#55BE7F"],
  ];
  return (
    <g>
      <path d={`M${r1(x - 1.4)} ${r1(-h * 0.16)} H${r1(x + 1.4)} V0.5 H${r1(x - 1.4)} Z`} fill={TRUNK} />
      {tiers.map(([top, hem, half, shade, lit], i) => {
        const yT = r1(-h * top);
        const yH = r1(-h * hem);
        const w = h * half;
        const sag = r1(-h * hem + h * 0.06);
        return (
          <g key={i}>
            <path d={`M${x} ${yT} L${r1(x + w)} ${yH} Q${x} ${sag} ${r1(x - w)} ${yH} Z`} fill={shade} />
            <path d={`M${x} ${yT} L${x} ${sag} Q${r1(x - w * 0.5)} ${r1((sag + yH) / 2)} ${r1(x - w)} ${yH} Z`} fill={lit} />
          </g>
        );
      })}
    </g>
  );
}

// Leafy broadleaf tree: an irregular, slightly tall crown (five uneven lobes,
// so it reads as foliage rather than a ball) on a trunk with one branch,
// with a shaded underside and a sunlit top-left lobe. Base centre at (x, 0).
function Broadleaf({ x, h }: { x: number; h: number }) {
  const s = h / 26;
  const p = (dx: number, dy: number) => `${r1(x + dx * s)} ${r1(dy * s)}`;
  return (
    <g>
      <path d={`M${p(-1.3, 0)} L${p(-1, -11)} L${p(-4, -15)} L${p(-3, -15.6)} L${p(0, -12.5)} L${p(1, -13)} L${p(1.4, 0)} Z`} fill={TRUNK} />
      <path
        d={`M${p(-9, -12)} C${p(-13, -14)} ${p(-12, -20)} ${p(-8, -21)} C${p(-9, -27)} ${p(-3, -29)} ${p(0, -26)} C${p(3, -30)} ${p(9, -27)} ${p(8, -22)} C${p(12, -20)} ${p(12, -13)} ${p(8, -12)} C${p(5, -9)} ${p(-5, -9.5)} ${p(-9, -12)} Z`}
        fill={LEAF_MID}
      />
      <path d={`M${p(-9, -12)} C${p(-5, -9.5)} ${p(5, -9)} ${p(8, -12)} C${p(6, -14.5)} ${p(-5, -15)} ${p(-9, -12)} Z`} fill={LEAF_DARK} />
      <path d={`M${p(-7, -19)} C${p(-8, -24)} ${p(-3, -26.5)} ${p(-0.5, -24)} C${p(-1, -21)} ${p(-4, -18.5)} ${p(-7, -19)} Z`} fill={LEAF_LIGHT} />
    </g>
  );
}

// A small grove: conifers and broadleafs mixed, in one of five layouts so
// groves across the map don't read as copies. Footprint ≈ x -22…25, y -30…3.
export function TreeCluster({ variant = 0 }: { variant?: number }) {
  const layouts = [
    [<Conifer key="a" x={-12} h={21} />, <Conifer key="b" x={2} h={29} />, <Broadleaf key="c" x={15} h={22} />],
    [<Broadleaf key="a" x={-11} h={24} />, <Conifer key="b" x={4} h={27} />, <Conifer key="c" x={15} h={19} />],
    [<Conifer key="a" x={-13} h={25} />, <Broadleaf key="b" x={1} h={26} />, <Conifer key="c" x={14} h={21} />],
    [<Conifer key="a" x={-8} h={28} />, <Broadleaf key="b" x={10} h={25} />],
    [<Conifer key="a" x={-15} h={18} />, <Conifer key="b" x={-4} h={24} />, <Broadleaf key="c" x={8} h={20} />, <Conifer key="d" x={18} h={17} />],
  ];
  return (
    <g>
      <ellipse cx="1" cy="1" rx="22" ry="3" fill="#178A86" opacity="0.22" />
      {layouts[variant % layouts.length]}
    </g>
  );
}

// One mountain peak, apex (ax, ay) on a base from lx to rx at y = 0. Slopes
// curve in (steeper near the summit); a curved ridge splits a sunlit left
// face from a shaded right face. Peaks behind others are a paler green.
// Only peaks tall enough to reach the snow line get a cap, which ends in soft
// uneven drips with its right half in shade.
type PeakSpec = { ax: number; ay: number; lx: number; rx: number; back?: boolean };
function Peak({ ax, ay, lx, rx, back = false }: PeakSpec) {
  const h = -ay;
  const leftCtl = `${r1((lx + ax) / 2 + (ax - lx) * 0.15)} ${r1(ay * 0.33)}`;
  const rightCtl = `${r1((ax + rx) / 2 - (rx - ax) * 0.15)} ${r1(ay * 0.43)}`;
  const ridgeX = r1(ax + (rx - ax) * 0.27);
  const ridgeCtl = `${r1(ax + (rx - ax) * 0.17)} ${r1(ay * 0.48)}`;

  let snow = null;
  if (h >= 26) {
    const yb = ay + h * 0.28;
    const xl = ax + (lx - ax) * 0.25;
    const xr = ax + (rx - ax) * 0.25;
    const w = (xr - xl) / 3;
    let cap = `M${ax} ${ay} L${r1(xl)} ${r1(yb)}`;
    for (let k = 0; k < 3; k++) {
      const x0 = xl + w * k;
      cap += ` Q${r1(x0 + w / 2)} ${r1(yb + (k === 1 ? 1.8 : 3.4))} ${r1(x0 + w)} ${r1(k === 2 ? yb : yb - 0.8)}`;
    }
    const sx = ax + (rx - ax) * 0.09;
    snow = (
      <>
        <path d={cap + " Z"} fill="#FFFFFF" />
        <path d={`M${ax} ${ay} L${r1(xr)} ${r1(yb)} Q${r1((xr + sx) / 2)} ${r1(yb + 2.4)} ${r1(sx)} ${r1(yb + 0.6)} Z`} fill="#D6EBF3" />
      </>
    );
  }
  return (
    <g>
      <path d={`M${lx} 0 Q${leftCtl} ${ax} ${ay} Q${rightCtl} ${rx} 0 Z`} fill={back ? "#6CC49A" : "#58B890"} />
      <path d={`M${ax} ${ay} Q${rightCtl} ${rx} 0 H${ridgeX} Q${ridgeCtl} ${ax} ${ay} Z`} fill={back ? "#45A27E" : "#348A6B"} />
      {snow}
    </g>
  );
}

// Four mountain shapes (twin peaks, a tall peak with a bare shoulder, a
// three-peak ridge, a broad low massif), each with grassy foothills blending
// the base into the land. The sunlit side stays on the left in every one, so
// variety never fights the lighting. Footprint ≈ x -38…48, y -46…1.
const MOUNTAIN_SHAPES: { peaks: PeakSpec[]; hills: string }[] = [
  {
    peaks: [{ ax: 26, ay: -30, lx: 6, rx: 44, back: true }, { ax: -6, ay: -46, lx: -34, rx: 20 }],
    hills: "M-38 1 Q-27 -7 -15 -2.5 Q-3 -8 9 -2.5 Q23 -7.5 34 -2.5 Q42 -6 48 1 Z",
  },
  {
    peaks: [{ ax: -18, ay: -24, lx: -38, rx: 4, back: true }, { ax: 6, ay: -46, lx: -26, rx: 40 }],
    hills: "M-38 1 Q-30 -5 -20 -3 Q-8 -9 4 -3 Q16 -6 28 -3.5 Q40 -8 48 1 Z",
  },
  {
    peaks: [
      { ax: -20, ay: -32, lx: -38, rx: -2, back: true },
      { ax: 26, ay: -28, lx: 4, rx: 48, back: true },
      { ax: 4, ay: -40, lx: -22, rx: 30 },
    ],
    hills: "M-38 1 Q-27 -7 -15 -2.5 Q-3 -8 9 -2.5 Q23 -7.5 34 -2.5 Q42 -6 48 1 Z",
  },
  {
    peaks: [{ ax: 32, ay: -20, lx: 16, rx: 48, back: true }, { ax: 2, ay: -34, lx: -36, rx: 40 }],
    hills: "M-38 1 Q-30 -5 -20 -3 Q-8 -9 4 -3 Q16 -6 28 -3.5 Q40 -8 48 1 Z",
  },
];
export function Mountain({ variant = 0 }: { variant?: number }) {
  const { peaks, hills } = MOUNTAIN_SHAPES[variant % MOUNTAIN_SHAPES.length];
  return (
    <g>
      <ellipse cx="4" cy="1" rx="40" ry="3" fill="#178A86" opacity="0.2" />
      {peaks.map((p, i) => (
        <Peak key={i} {...p} />
      ))}
      <path d={hills} fill="#63CF8B" />
    </g>
  );
}

export function Pyramids() {
  return (
    <g>
      <path d="M-26 0 L-6 -30 L14 0 Z" fill="#E8C27A" />
      <path d="M-6 -30 L14 0 H-2 Z" fill="#C99A4E" />
      <path d="M8 0 L22 -20 L36 0 Z" fill="#E8C27A" />
      <path d="M22 -20 L36 0 H25 Z" fill="#C99A4E" />
    </g>
  );
}

export function Ship() {
  return (
    <g>
      <path d="M-20 -6 H20 L13 4 H-13 Z" fill="#8A5A2A" />
      <line x1="0" y1="-6" x2="0" y2="-36" stroke="#5A3A1A" strokeWidth="2" />
      <path d="M2 -34 L22 -12 H2 Z" fill="#FFFFFF" />
      <path d="M-2 -30 L-16 -12 H-2 Z" fill="#F4F8FB" />
      <path d="M0 -36 L10 -33 L0 -30 Z" fill="var(--color-gold-400)" />
      <path d="M-26 6 Q-16 2 -6 6 T14 6 T30 6" stroke="#FFFFFF" strokeWidth="2" fill="none" opacity="0.7" />
    </g>
  );
}

export function Wave() {
  return (
    <path
      d="M-14 0 Q-7 -6 0 0 T14 0"
      stroke="#FFFFFF"
      strokeWidth="2.4"
      fill="none"
      strokeLinecap="round"
      opacity="0.55"
    />
  );
}

// Kid explorer walking right, feet at (0, 0).
export function Explorer() {
  return (
    <g className="atlas-step">
      {/* backpack with flap + bedroll */}
      <rect x="-17" y="-60" width="13" height="27" rx="4" fill="var(--color-gold-500)" />
      <rect x="-17" y="-60" width="13" height="8" rx="3" fill="var(--color-gold-600)" />
      <rect x="-19" y="-36" width="17" height="6" rx="3" fill="var(--color-brand-700)" />
      {/* back leg + arm */}
      <g className="atlas-leg-b">
        <line x1="-2" y1="-25" x2="-2" y2="-5" stroke="#2F3B52" strokeWidth="6" strokeLinecap="round" />
        <path d="M-6 -4 H4 Q7 -4 7 -1 V0 H-6 Z" fill="#6B3F22" />
      </g>
      <g className="atlas-arm-a">
        <line x1="-1" y1="-52" x2="-1" y2="-35" stroke="#E9B486" strokeWidth="4.5" strokeLinecap="round" />
      </g>
      {/* shirt, strap, belt, shorts */}
      <rect x="-8.5" y="-57" width="17" height="31" rx="6" fill="var(--color-brand-500)" />
      <path d="M-6 -56 L6 -30" stroke="var(--color-gold-700)" strokeWidth="2.5" />
      <path d="M-3 -57 L1 -51 L5 -57" fill="none" stroke="var(--color-brand-700)" strokeWidth="1.6" />
      <rect x="-8.5" y="-31" width="17" height="9" rx="3" fill="#C8A26B" />
      <rect x="-8.5" y="-31" width="17" height="2.5" fill="#6B4A2A" />
      {/* front leg + arm holding a rolled map */}
      <g className="atlas-leg-a">
        <line x1="2" y1="-25" x2="2" y2="-5" stroke="#3A4862" strokeWidth="6" strokeLinecap="round" />
        <path d="M-2 -4 H8 Q11 -4 11 -1 V0 H-2 Z" fill="#7A4A2A" />
      </g>
      <g className="atlas-arm-b">
        <line x1="2" y1="-52" x2="4" y2="-35" stroke="#F7C9A0" strokeWidth="4.5" strokeLinecap="round" />
        <g transform="translate(5 -33) rotate(-30)">
          <rect x="-2.5" y="-11" width="5" height="18" rx="2.5" fill="#F3E3BE" />
          <line x1="-2.5" y1="-2" x2="2.5" y2="-2" stroke="#C99A4E" strokeWidth="1" />
        </g>
      </g>
      {/* head: hair, ear, face */}
      <circle cx="1" cy="-69" r="12.5" fill="#F7C9A0" />
      <path d="M-11 -70 C-12 -78 -4 -82 4 -80 L-2 -72 C-6 -70 -8 -66 -10 -64 Z" fill="#3B2A20" />
      <circle cx="-4" cy="-67" r="2.6" fill="#EDB58C" />
      <circle cx="7.5" cy="-70" r="1.7" fill="#2B2B2B" />
      <circle cx="8.2" cy="-70.6" r="0.5" fill="#FFFFFF" />
      <circle cx="8" cy="-64" r="2.2" fill="#F49A8B" opacity="0.6" />
      <path d="M5 -62 Q8 -60 10.5 -62.5" stroke="#8A4B3A" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      {/* explorer hat */}
      <ellipse cx="1" cy="-78" rx="16" ry="3.8" fill="var(--color-gold-500)" />
      <path d="M-8 -79 C-8 -92 10 -92 10 -79 Z" fill="var(--color-gold-400)" />
      <rect x="-8" y="-82" width="18" height="3" fill="var(--color-brand-600)" />
    </g>
  );
}
