import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronDown, Sparkles } from "lucide-react";
import { ATLAS_BOOKS, ATLAS_COURSE_ID, ATLAS_HERO, ATLAS_STOPS } from "@/lib/atlas";
import { courses } from "@/lib/data";
import { LAND } from "@/lib/world-shapes";
import {
  Balloon,
  Birds,
  Cloud,
  Explorer,
  Mountain,
  TreeCluster,
  Pyramids,
  Ship,
  Wave,
} from "./atlas-art";

// Home hero: copy on the left, the ATLAS book on the right, and a huge globe
// curving across the bottom as the backdrop (a small explorer walks along its
// horizon while the continents roll past). Pure SVG/CSS animation, no client
// JS; everything stops under prefers-reduced-motion (.atlas-* in globals.css).

const atlas = courses.find((c) => c.id === ATLAS_COURSE_ID);

// ---- Planet backdrop geometry (viewBox 1600 x 900, anchored to the bottom) ----
const VB_W = 1600;
const VB_H = 900;
const P_R = 1500; // planet radius
const P_CX = VB_W / 2;
const P_TOP = 600; // y of the horizon's highest point
const P_CY = P_TOP + P_R;
// Equirectangular strip for lat 80…-60, sized so the northern continents
// sit in the visible cap. Two copies scroll left for a seamless loop.
const STRIP_W = 1800;
const STRIP_H = 700;
const LAT_TOP = 80;
const LAT_SPAN = 140;
const sx = (lon: number) => Math.round(((lon + 180) / 360) * STRIP_W);
const sy = (lat: number) => Math.round(((LAT_TOP - lat) / LAT_SPAN) * STRIP_H);
const LAND_PATHS = LAND.map(
  (pts) => "M" + pts.map(([lon, lat]) => `${sx(lon)} ${sy(lat)}`).join("L") + "Z"
);
const FLAGS = ATLAS_STOPS.map((s) => ({ ...s, x: sx(s.lon), y: sy(s.lat) }));
const GREENLAND = 1; // index in LAND — drawn as ice
// Sunny, fresh palette for the globe: a leafy green with a pale sunlit rim
// on a bright sea.
const LAND_FILL = "#5BCB85";
const LAND_EDGE = "#B4F0C4";

// Little landmarks that ride along with the continents ([lon, lat, scale]).
type Decor = [number, number, number];

type Pt = [number, number];
type Box = [number, number, number, number]; // x1, y1, x2, y2
const LAND_XY: Pt[][] = LAND.map((pts) => pts.map(([lon, lat]) => [sx(lon), sy(lat)] as Pt));
function inside(x: number, y: number, poly: Pt[]) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
const onLand = (x: number, y: number) => LAND_XY.some((poly, i) => i !== GREENLAND && inside(x, y, poly));
const overlaps = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

// Footprint of each flag: pole, pennant and the label above-right of it.
// Thai vowel/tone marks stack on a letter, so they add no width.
const labelWidth = (s: string) => [...s].filter((ch) => !/[ัิ-ฺ็-๎]/.test(ch)).length * 12;
const FLAG_BOXES: Box[] = FLAGS.map((f) => [f.x - 6, f.y - 58, f.x + 10 + labelWidth(f.label), f.y + 6]);

// Places landmarks so none sits on a flag label, on another landmark, or
// hangs off a coast: each one slides east/west in small steps until its whole
// base is on land and its box is clear, and is dropped if no spot fits.
// `local` is the art piece's bounding box around its own origin.
function placeOnLand(list: Decor[], local: Box, taken: Box[]): Decor[] {
  const placed: Decor[] = [];
  for (const [lon, lat, k] of list) {
    for (const shift of [0, 6, -6, 12, -12, 18, -18, 24, -24]) {
      const x = sx(lon + shift);
      const y = sy(lat);
      const box: Box = [x + local[0] * k, y + local[1] * k, x + local[2] * k, y + local[3] * k];
      const grounded = onLand(box[0], y - 2) && onLand(x, y - 2) && onLand(box[2], y - 2);
      if (grounded && !taken.some((t) => overlaps(t, box))) {
        taken.push(box);
        placed.push([lon + shift, lat, k]);
        break;
      }
    }
  }
  return placed;
}
const TAKEN: Box[] = [...FLAG_BOXES];
const MOUNTAINS = placeOnLand([[-114, 44, 1], [84, 32, 1.2], [10, 46, 0.8], [46, 40, 0.8], [100, 45, 0.9]], [-38, -46, 48, 1], TAKEN);
const PYRAMIDS = placeOnLand([[30, 27, 1]], [-26, -30, 36, 0], TAKEN);
const TREES = placeOnLand(
  [[-112, 56, 1], [-96, 52, 1.1], [-80, 50, 0.9], [-125, 62, 0.9], [18, 58, 1], [32, 55, 0.9], [60, 60, 1], [95, 62, 1.1], [112, 56, 0.9], [132, 54, 1]],
  [-24, -30, 26, 3],
  TAKEN
);
const SHIPS: Decor[] = [[-40, 38, 1], [-25, 22, 0.8], [160, 30, 0.9], [-150, 45, 0.85]];
const WAVES: Decor[] = [
  [-160, 60, 1], [-145, 30, 1], [-130, 15, 0.9], [-60, 50, 1], [-50, 25, 0.9], [-20, 50, 1], [-10, 30, 0.8],
  [5, 15, 0.9], [60, 15, 1], [70, -5, 0.9], [150, 50, 1], [170, 20, 0.9], [175, 55, 0.8], [-170, 35, 0.9],
];
const at = ([lon, lat, k]: Decor) => `translate(${sx(lon)} ${sy(lat)}) scale(${k})`;

function MapStrip({ offset }: { offset: number }) {
  return (
    <g transform={`translate(${offset} 0)`}>
      {/* pale turquoise shallows hugging every coast */}
      <g fill="#A6EEF7" stroke="#A6EEF7" strokeWidth="18" strokeLinejoin="round" opacity="0.55">
        {LAND_PATHS.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <g fill="#178A86" opacity="0.28" transform="translate(4 6)">
        {LAND_PATHS.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      {WAVES.map((d, i) => (
        <g key={`w${i}`} transform={at(d)}>
          <Wave />
        </g>
      ))}
      {/* Land is drawn in two passes — every coastline outline first, then
          every fill on top — so where continents meet (Panama, Suez) one
          landmass's outline never cuts across the other. */}
      <g fill={LAND_EDGE} stroke={LAND_EDGE} strokeWidth="5" strokeLinejoin="round">
        {LAND_PATHS.map((d, i) => (i === GREENLAND ? null : <path key={i} d={d} />))}
      </g>
      <g fill={LAND_FILL}>
        {LAND_PATHS.map((d, i) => (i === GREENLAND ? null : <path key={i} d={d} />))}
      </g>
      <path d={LAND_PATHS[GREENLAND]} fill="#F7FCFF" stroke="#D3EDF8" strokeWidth="2.5" strokeLinejoin="round" />
      {SHIPS.map((d, i) => (
        <g key={`s${i}`} transform={at(d)}>
          <Ship />
        </g>
      ))}
      {MOUNTAINS.map((d, i) => (
        <g key={`m${i}`} transform={at(d)}>
          <Mountain variant={i} />
        </g>
      ))}
      {TREES.map((d, i) => (
        <g key={`t${i}`} transform={at(d)}>
          <TreeCluster variant={i} />
        </g>
      ))}
      {PYRAMIDS.map((d, i) => (
        <g key={`py${i}`} transform={at(d)}>
          <Pyramids />
        </g>
      ))}
      {FLAGS.map((f) => (
        <g key={f.label} transform={`translate(${f.x} ${f.y})`}>
          <line x1="0" y1="0" x2="0" y2="-30" stroke="var(--color-brand-900)" strokeWidth="2.5" />
          <path d="M0 -30 L24 -24 L0 -17 Z" fill="var(--color-gold-400)" />
          <text
            x="5"
            y="-36"
            fontSize="20"
            fontWeight="600"
            fontFamily="var(--font-sans)"
            fill="var(--color-white)"
            stroke="var(--color-brand-900)"
            strokeWidth="3.5"
            paintOrder="stroke"
          >
            {f.label}
          </text>
        </g>
      ))}
    </g>
  );
}

export function PlanetBackdrop() {
  return (
    <svg
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-0 -z-10 h-full w-full [mask-image:linear-gradient(to_bottom,black_75%,transparent)]"
      aria-hidden="true"
    >
      <defs>
        <clipPath id="atlas-planet-clip">
          <circle cx={P_CX} cy={P_CY} r={P_R} />
        </clipPath>
        <linearGradient id="atlas-planet-ocean" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8FE4FF" />
          <stop offset="18%" stopColor="#4DC2F4" />
          <stop offset="40%" stopColor="#2E9EE4" />
        </linearGradient>
      </defs>

      {/* sky: fluffy clouds, a balloon, a flock of birds */}
      <g className="atlas-cloud" style={{ animationDuration: "70s" }}>
        <g transform="translate(220 200)">
          <Cloud w={240} />
        </g>
      </g>
      <g className="atlas-cloud" style={{ animationDuration: "95s", animationDelay: "-45s" }} opacity="0.9">
        <g transform="translate(900 120)">
          <Cloud w={170} />
        </g>
      </g>
      <g className="atlas-cloud" style={{ animationDuration: "85s", animationDelay: "-25s" }} opacity="0.85">
        <g transform="translate(620 420)">
          <Cloud w={200} />
        </g>
      </g>
      <g className="atlas-cloud" style={{ animationDuration: "60s", animationDelay: "-10s" }}>
        <g transform="translate(400 120)">
          <Birds />
        </g>
      </g>

      {/* atmosphere glow + ocean */}
      <circle cx={P_CX} cy={P_CY} r={P_R + 22} fill="#FFFFFF" opacity="0.45" />
      <circle cx={P_CX} cy={P_CY} r={P_R} fill="url(#atlas-planet-ocean)" />

      {/* rolling continents */}
      <g clipPath="url(#atlas-planet-clip)">
        <g transform={`translate(0 ${P_TOP + 6})`}>
          <g className="atlas-roll">
            <MapStrip offset={0} />
            <MapStrip offset={STRIP_W} />
          </g>
        </g>
      </g>

      {/* the explorer on the horizon */}
      <g transform={`translate(${P_CX} ${P_TOP + 2}) scale(1.1)`}>
        <ellipse cx="0" cy="0" rx="14" ry="3" fill="#0B3D6B" opacity="0.25" />
        <Explorer />
      </g>
    </svg>
  );
}

// The printed set (ATLAS_BOOKS) fanned out like a hand of cards, book 1 in
// front; tilt angles are per book, front first.
const FAN_TILT = [-7, 4, 14, 24];

function AtlasBookFan() {
  const back_to_front = ATLAS_BOOKS.map((book, i) => ({ book, i })).reverse();
  return (
    <div className="atlas-float relative mx-auto w-[250px] sm:w-[300px] lg:w-[320px]">
      <div className="relative aspect-[210/297] w-[74%]">
        {back_to_front.map(({ book, i }) => (
          <div
            key={book.src}
            className="absolute top-0 h-full w-full overflow-hidden rounded-md bg-white shadow-xl shadow-brand-950/30 ring-1 ring-black/5"
            style={{
              left: `${i * 7}%`,
              transform: `rotate(${FAN_TILT[i] ?? 0}deg)`,
              transformOrigin: "50% 100%",
            }}
          >
            <Image
              src={book.src}
              alt={i === 0 ? "ปกหนังสือ BIO Atlas ชุด 4 เล่ม" : ""}
              fill
              priority={i === 0}
              sizes="240px"
              className="object-cover"
            />
          </div>
        ))}
      </div>
      {/* ground shadow */}
      <div className="mx-auto mt-6 h-4 w-3/4 rounded-full bg-brand-950/20 blur-md" />
    </div>
  );
}

// The ATLAS book: the real book set when there is one, else the single cover
// image (ATLAS_HERO.coverImage), else a drawn placeholder cover.
function AtlasBook() {
  if (ATLAS_BOOKS.length > 1) return <AtlasBookFan />;
  return (
    <div className="atlas-float relative mx-auto w-[230px] sm:w-[280px] lg:w-[300px]" style={{ perspective: "1200px" }}>
      <div
        className="relative aspect-[210/297] w-full"
        style={{ transform: "rotateY(-16deg) rotateX(3deg)", transformStyle: "preserve-3d" }}
      >
        {/* page block peeking out on the right */}
        <div className="absolute -right-3 top-2 bottom-2 w-4 rounded-r-md bg-[repeating-linear-gradient(90deg,var(--color-white)_0_2px,var(--color-slate-200)_2px_3px)] shadow-md" />
        <div className="absolute inset-0 overflow-hidden rounded-l-md rounded-r-xl shadow-2xl shadow-brand-950/40">
          {ATLAS_HERO.coverImage ? (
            <Image
              src={ATLAS_HERO.coverImage}
              alt={`ปกหนังสือ ${ATLAS_HERO.title}`}
              fill
              priority
              sizes="300px"
              className="object-cover"
            />
          ) : (
            <div className="relative h-full w-full bg-gradient-to-br from-brand-600 via-brand-800 to-brand-950 text-center">
              <div className="absolute inset-y-0 left-0 w-5 bg-black/25" />
              <div className="absolute inset-y-0 left-5 w-px bg-white/10" />
              {/* faint map texture: graticule + dotted route */}
              <svg viewBox="0 0 300 400" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
                <g fill="none" stroke="var(--color-gold-300)" strokeOpacity="0.12" strokeWidth="1">
                  {[60, 120, 180, 240, 300, 360].map((y) => (
                    <path key={y} d={`M20 ${y} Q150 ${y - 18} 300 ${y}`} />
                  ))}
                  {[70, 130, 190, 250].map((x) => (
                    <path key={x} d={`M${x} 0 Q${x - 14} 200 ${x} 400`} />
                  ))}
                </g>
                <path
                  d="M60 330 C100 280 140 360 190 300 S260 250 270 200"
                  fill="none"
                  stroke="var(--color-gold-300)"
                  strokeOpacity="0.35"
                  strokeWidth="2"
                  strokeDasharray="3 6"
                />
              </svg>
              <div className="absolute inset-4 left-8 rounded border-2 border-gold-400/70" />
              <div className="absolute inset-6 left-10 rounded border border-gold-400/35" />
              {/* corner ornaments */}
              {[
                "left-9 top-5 border-l-2 border-t-2",
                "right-5 top-5 border-r-2 border-t-2",
                "left-9 bottom-5 border-l-2 border-b-2",
                "right-5 bottom-5 border-r-2 border-b-2",
              ].map((pos) => (
                <span key={pos} className={`absolute h-5 w-5 border-gold-300 ${pos}`} aria-hidden="true" />
              ))}
              {/* ribbon bookmark */}
              <div className="absolute -bottom-2 right-10 h-14 w-4 bg-gold-500 [clip-path:polygon(0_0,100%_0,100%_100%,50%_80%,0_100%)]" aria-hidden="true" />
              <div className="relative flex h-full flex-col items-center justify-between py-10 pl-6 pr-2">
                <p className="text-[0.65rem] tracking-[0.35em] text-gold-300/90">WARIT BIOLOGY</p>
                <div className="flex flex-col items-center">
                  {/* globe emblem */}
                  <svg viewBox="0 0 100 100" className="h-20 w-20 sm:h-24 sm:w-24" aria-hidden="true">
                    <g fill="none" stroke="var(--color-gold-400)" strokeWidth="2">
                      <circle cx="50" cy="50" r="40" />
                      <ellipse cx="50" cy="50" rx="18" ry="40" />
                      <line x1="10" y1="50" x2="90" y2="50" />
                      <path d="M16 30 H84 M16 70 H84" strokeOpacity="0.7" />
                    </g>
                    <path d="M50 4 L54 14 L50 12 L46 14 Z" fill="var(--color-gold-300)" />
                  </svg>
                  <div className="mt-4 border-y border-gold-400/50 px-3 py-1.5">
                    <p className="font-display text-4xl sm:text-5xl font-bold tracking-[0.18em] text-gold-300 [text-shadow:0_1px_0_rgba(0,0,0,0.35)]">
                      {ATLAS_HERO.title}
                    </p>
                  </div>
                  <p className="mt-2 text-sm text-brand-100">ชีววิทยา ม.ปลาย</p>
                  <p className="mt-1 text-[0.65rem] tracking-[0.3em] text-gold-300/80">A MAP OF LIFE</p>
                </div>
                <p className="text-xs text-brand-200">ครูวริศ ฤทธิ์มานะ</p>
              </div>
              {/* light sheen */}
              <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/10 to-white/0" />
            </div>
          )}
        </div>
      </div>
      {/* ground shadow */}
      <div className="mx-auto mt-6 h-4 w-3/4 rounded-full bg-brand-950/20 blur-md" />
    </div>
  );
}

export function AtlasHero() {
  return (
    <section aria-labelledby="atlas-title" className="relative isolate overflow-hidden">
      <PlanetBackdrop />
      {/* Balloon floats in the left page gutter — only on wide screens, where
          that gutter exists and it can't drift over the copy. */}
      <svg
        viewBox="-70 -160 140 170"
        className="atlas-balloon pointer-events-none absolute left-6 top-[34%] -z-10 hidden w-24 xl:block 2xl:left-16 2xl:w-28"
        aria-hidden="true"
      >
        <Balloon />
      </svg>

      <div className="mx-auto grid min-h-[calc(100svh-4rem)] max-w-6xl grid-cols-1 items-center gap-12 px-4 pb-44 pt-8 sm:px-6 sm:pb-56 lg:grid-cols-2 lg:gap-8 lg:px-8 lg:pb-64">
        {/* Copy */}
        <div className="text-center lg:text-left">
          <span className="atlas-rise inline-flex items-center gap-1.5 rounded-full border border-gold-300 bg-gold-100/90 px-3 py-1.5 text-xs text-gold-900">
            <Sparkles className="h-3.5 w-3.5 text-gold-600" />
            <span className="font-semibold tracking-[0.2em]">{ATLAS_HERO.eyebrow}</span>
            <span aria-hidden="true">·</span>
            {ATLAS_HERO.eyebrowThai}
          </span>
          <h1
            id="atlas-title"
            className="atlas-rise font-display mt-5 text-7xl sm:text-8xl font-bold tracking-[0.14em] text-brand-900"
            style={{ animationDelay: "0.1s", textShadow: "0 6px 30px rgba(255,255,255,0.7)" }}
          >
            {ATLAS_HERO.title}
          </h1>
          <p className="atlas-rise mt-3 text-lg sm:text-xl italic text-brand-800" style={{ animationDelay: "0.2s" }}>
            “{ATLAS_HERO.tagline}”
          </p>
          {atlas && (
            <p
              className="atlas-rise mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-700 lg:mx-0"
              style={{ animationDelay: "0.3s" }}
            >
              {atlas.shortDescription}
            </p>
          )}
          <div
            className="atlas-rise mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start"
            style={{ animationDelay: "0.4s" }}
          >
            <Link
              href={`/courses/${ATLAS_COURSE_ID}`}
              className="group inline-flex h-12 items-center gap-2 rounded-full bg-gold-400 px-8 text-base font-semibold text-brand-950 shadow-lg shadow-gold-600/30 transition-colors hover:bg-gold-300"
            >
              {ATLAS_HERO.cta}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link
              href="/courses"
              className="inline-flex h-12 items-center rounded-full bg-white/70 px-6 text-sm font-medium text-brand-800 backdrop-blur-sm hover:bg-white/90"
            >
              ดูคอร์สทั้งหมด
            </Link>
          </div>
          {atlas && (
            <dl
              className="atlas-rise mt-8 flex items-center justify-center gap-8 border-t border-brand-900/10 pt-6 lg:justify-start"
              style={{ animationDelay: "0.5s" }}
            >
              {[
                { value: atlas.category, label: "ครบทุกบท" },
                atlas.lessons > 0 ? { value: `${atlas.lessons}`, label: "บทเรียน" } : { value: "4", label: "เล่ม" },
                { value: `~${atlas.hours}`, label: "ชั่วโมง" },
              ].map((s) => (
                <div key={s.label}>
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="text-2xl font-bold text-brand-900">{s.value}</dd>
                  <dd className="text-sm text-slate-600">{s.label}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {/* Book with floating notes */}
        <div className="atlas-rise relative mx-auto w-full max-w-md" style={{ animationDelay: "0.25s" }}>
          <AtlasBook />
          <div className="atlas-float-alt absolute left-0 top-[44%] flex items-center gap-3 rounded-2xl border border-white/80 bg-white/85 p-3 shadow-xl shadow-brand-900/10 backdrop-blur-md sm:-left-4 sm:p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-100">
              <Sparkles className="h-5 w-5 text-gold-600" />
            </div>
            <div className="text-left">
              <div className="text-xs text-slate-500">เรียนแบบเห็นภาพ</div>
              <div className="text-sm font-semibold text-slate-900">เข้าใจ ไม่ต้องท่องจำ</div>
            </div>
          </div>
          <div className="atlas-float absolute bottom-14 right-0 flex items-center gap-3 rounded-2xl border border-white/80 bg-white/85 p-3 shadow-xl shadow-brand-900/10 backdrop-blur-md sm:-right-4 sm:p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100">
              <CheckCircle2 className="h-5 w-5 text-brand-600" />
            </div>
            <div className="text-left">
              <div className="text-xs text-slate-500">เนื้อหาครบ</div>
              <div className="text-sm font-semibold text-slate-900">ตามหลักสูตร สสวท.</div>
            </div>
          </div>
        </div>
      </div>

      <a
        href="#courses"
        className="atlas-bob absolute bottom-4 left-1/2 flex h-11 w-11 -translate-x-1/2 items-center justify-center rounded-full text-brand-800 hover:text-brand-950"
        aria-label="เลื่อนไปที่คอร์สแนะนำ"
      >
        <ChevronDown className="h-6 w-6" />
      </a>
    </section>
  );
}
