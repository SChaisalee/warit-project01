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
export function PineCluster() {
  const pine = (x: number, h: number) => (
    <g key={x}>
      <rect x={x - 1.5} y={-4} width="3" height="5" fill="#6B4A2A" />
      <path d={`M${x} ${-h} L${x + h * 0.42} -3 H${x - h * 0.42} Z`} fill="var(--color-brand-700)" />
      <path d={`M${x} ${-h} L${x + h * 0.2} ${-h * 0.45} H${x - h * 0.06} Z`} fill="var(--color-brand-600)" />
    </g>
  );
  return <g>{[pine(-12, 20), pine(0, 28), pine(13, 22)]}</g>;
}

export function Mountain() {
  return (
    <g>
      <path d="M-34 0 L-6 -46 L20 0 Z" fill="var(--color-brand-700)" />
      <path d="M-6 -46 L20 0 H2 Z" fill="var(--color-brand-800)" opacity="0.6" />
      <path d="M-6 -46 L-14 -33 L-9 -36 L-5 -31 L-1 -36 L2 -34 Z" fill="#FFFFFF" />
      <path d="M8 0 L26 -28 L44 0 Z" fill="var(--color-brand-600)" />
      <path d="M26 -28 L20 -19 L24 -21 L28 -18 L31 -21 Z" fill="#FFFFFF" />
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
