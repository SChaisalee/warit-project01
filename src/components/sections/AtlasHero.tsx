import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronDown, Sparkles } from "lucide-react";
import { ATLAS_BOOKS, ATLAS_COURSE_ID, ATLAS_HERO } from "@/lib/atlas";
import { courses } from "@/lib/data";
import { THEME, type ThemeImage } from "@/lib/theme";
import { CloudImage } from "@/components/layout/SkyBackdrop";
import { RandomTrailStart } from "@/components/sections/RandomTrailStart";

// Home hero: copy on the left, the ATLAS book (the real printed set) on the
// right, and a side-scrolling trail along the bottom as the backdrop: the
// explorer walks on the spot while the world slides past in layers (far
// forest slow, the map's landmarks and the path at walking speed). Night sky
// with stars and clouds above. All art comes from the theme (lib/theme.ts).
// Pure SVG/CSS animation, no client JS; it stops under prefers-reduced-motion.

const atlas = courses.find((c) => c.id === ATLAS_COURSE_ID);

// ---- Trail backdrop geometry (viewBox 1600 x 900, anchored to the bottom) ----
const VB_W = 1600;
const VB_H = 900;
const TRAIL = THEME.trail;
const ART_SCALE = 0.8; // source pixels -> viewBox units

// Every layer spends the same time on each zone, so all three change zone
// together: the ground covers 4 of its tiles per zone, the mid 2, the far 1.
// Where one zone meets the next, the far and ground layers crossfade over
// `fade` source pixels (the mid layer's objects have empty edges, so it just
// cuts).
const ZONE_SECONDS = 96;
// One full lap through every zone; the same for all three layers.
const LOOP_SECONDS = ZONE_SECONDS * TRAIL.zones.length;
const LAYERS = {
  far: { tilesPerZone: 1, fade: 360, filter: "brightness(0.72) saturate(0.9)" },
  mid: { tilesPerZone: 2, fade: 0, filter: "brightness(0.82)" },
  ground: { tilesPerZone: 4, fade: 240, filter: "brightness(0.88)" },
} as const;
type LayerName = keyof typeof LAYERS;

// Stack the layers: ground at the bottom edge, mid standing on the grass,
// the far scenery's ground line just above it.
const GROUND = TRAIL.zones[0].ground;
// On wide screens (book beside the copy) the whole trail is lifted
// TRAIL_LIFT units off the hero's bottom edge, the gap under the ground
// filled with the ground's base colour. On narrow screens the book sits at
// the bottom of the hero, so the trail stays low to keep the explorer in view.
const TRAIL_LIFT = 60;
const GROUND_BASE = "#1c3624";
const GROUND_TOP = VB_H - GROUND.h * ART_SCALE;
const GROUND_BAND_Y = GROUND_TOP + 208 * ART_SCALE; // every ground strip is plain base colour from row 207 down
const FEET_Y = GROUND_TOP + TRAIL.lines.feetY * ART_SCALE;
const GRASS_Y = GROUND_TOP + TRAIL.lines.grassY * ART_SCALE;
const MID_TOP = GRASS_Y + 4 - TRAIL.lines.baseY * ART_SCALE;
const FAR_TOP = GRASS_Y + 6 - TRAIL.lines.groundY * ART_SCALE; // far scenery meets the grass, no gap
const LAYER_TOP: Record<LayerName, number> = { far: FAR_TOP, mid: MID_TOP, ground: GROUND_TOP };

// Twinkling stars in the night sky (fixed positions, no randomness at render).
const STARS = Array.from({ length: 48 }, (_, i) => {
  const x = ((i * 467 + 113) % (VB_W + 1000)) - 500;
  const y = 30 + ((i * 271 + 59) % 520);
  return { x, y, s: i % 5 === 0 ? 3 : 2, delay: -((i * 0.73) % 4) };
});

// One layer: every zone's tiles for this layer, slid right and looped (the
// explorer faces left, so the world moves right under them and what is on
// the left arrives next; zones are therefore laid out right-to-left). Tiles
// start at the explorer's x, so a zone change reaches the explorer in every
// layer at the same moment.
type Fade = "in" | "out" | "both";
function TrailLayer({ name, idPrefix }: { name: LayerName; idPrefix: string }) {
  const { tilesPerZone, fade, filter } = LAYERS[name];
  const zones = [...TRAIL.zones].reverse();
  const w = zones[0][name].w * ART_SCALE;
  const h = zones[0][name].h * ART_SCALE;
  const overlap = zones.length > 1 ? fade * ART_SCALE : 0;
  const zoneLen = tilesPerZone * w - overlap;
  const loop = zones.length * zoneLen;
  const copies = Math.ceil(VB_W / loop) + 2;
  const id = `${idPrefix}-fade-${name}`;
  const edge = overlap / w;
  const tiles: { src: string; x: number; fade?: Fade }[] = [];
  for (let c = -1; c < copies - 1; c++) {
    zones.forEach((z, zi) => {
      for (let t = 0; t < tilesPerZone; t++) {
        const first = overlap > 0 && t === 0;
        const last = overlap > 0 && t === tilesPerZone - 1;
        const f: Fade | undefined = first && last ? "both" : first ? "in" : last ? "out" : undefined;
        tiles.push({ src: z[name].src, x: VB_W / 2 + c * loop + zi * zoneLen + t * w, fade: f });
      }
    });
  }
  // Masks (in tile-relative units) that fade a tile in on its left edge
  // and/or out on its right edge across the zone overlap, so neighbouring
  // zones crossfade instead of cutting.
  const masks: Record<Fade, [number, string][]> = {
    in: [[0, "#000"], [edge, "#fff"]],
    out: [[1 - edge, "#fff"], [1, "#000"]],
    both: [[0, "#000"], [edge, "#fff"], [1 - edge, "#fff"], [1, "#000"]],
  };
  return (
    <g style={{ filter }}>
      {overlap > 0 && (
        <defs>
          {(Object.keys(masks) as Fade[]).map((f) => (
            <g key={f}>
              <linearGradient id={`${id}-${f}-g`}>
                {masks[f].map(([o, c]) => (
                  <stop key={o} offset={o} stopColor={c} />
                ))}
              </linearGradient>
              <mask id={`${id}-${f}`} maskContentUnits="objectBoundingBox">
                <rect width="1" height="1" fill={`url(#${id}-${f}-g)`} />
              </mask>
            </g>
          ))}
        </defs>
      )}
      <g
        className="theme-scroll"
        style={{
          ["--scroll-from" as string]: `${-loop}px`,
          animationDuration: `${LOOP_SECONDS}s`,
          animationDelay: "var(--trail-start, 0s)", // random start, see RandomTrailStart
        }}
      >
        {/* 1px overlap hides hairline gaps between tiles */}
        {tiles.map((t, i) => (
          <image
            key={i}
            href={t.src}
            x={t.x - 0.5}
            y={LAYER_TOP[name]}
            width={w + 1}
            height={h}
            mask={t.fade ? `url(#${id}-${t.fade})` : undefined}
          />
        ))}
      </g>
    </g>
  );
}

// Narrow screens: "slice" fills the hero by height and crops the sides.
// Wide screens: "meet" sizes the trail by the hero's height (so it fits a
// short laptop screen) and the tiles simply run on past the viewBox sides.
export function TrailBackdrop({ fit, className = "" }: { fit: "slice" | "meet"; className?: string }) {
  const idPrefix = `trail-${fit}`;
  const walk = THEME.explorer.walk;
  const expH = 92;
  const expW = (expH * walk.frameW) / walk.frameH;
  return (
    <svg
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      preserveAspectRatio={`xMidYMax ${fit}`}
      className={`pointer-events-none absolute inset-0 -z-10 h-full w-full [mask-image:linear-gradient(to_bottom,black_93%,transparent)] ${className}`}
      aria-hidden="true"
    >
      {/* night sky: stars and drifting clouds */}
      {STARS.map((st, i) => (
        <rect
          key={i}
          x={st.x}
          y={st.y}
          width={st.s}
          height={st.s}
          fill="#f3ecd9"
          className="theme-twinkle"
          style={{ animationDelay: `${st.delay}s` }}
        />
      ))}
      {/* kept faint: they drift behind the cream hero text */}
      <CloudImage i={0} x={240} y={170} w={230} duration={80} opacity={0.35} />
      <CloudImage i={1} x={900} y={90} w={200} duration={105} delay={-50} opacity={0.3} />

      {/* -60px = TRAIL_LIFT (Tailwind needs the literal value) */}
      <g className="lg:[transform:translateY(-60px)]">
        <TrailLayer name="far" idPrefix={idPrefix} />
        <TrailLayer name="mid" idPrefix={idPrefix} />
        <TrailLayer name="ground" idPrefix={idPrefix} />
        {/* one flat strip over the ground's plain bottom band and the gap
            under it when lifted: no tile seams can show there */}
        <rect
          x={-1000}
          y={GROUND_BAND_Y}
          width={VB_W + 2000}
          height={VB_H + TRAIL_LIFT - GROUND_BAND_Y}
          fill={GROUND_BASE}
          style={{ filter: LAYERS.ground.filter }}
        />

        {/* the explorer walking on the spot, on the path (4-frame sprite) */}
        <svg
          x={VB_W / 2 - expW / 2}
          y={FEET_Y - expH + 4}
          width={expW}
          height={expH}
          viewBox={`0 0 ${walk.frameW} ${walk.frameH}`}
          overflow="hidden"
        >
          <image href={walk.src} width={walk.frameW * walk.frames} height={walk.frameH} className="theme-walk" />
        </svg>
      </g>
    </svg>
  );
}

// Small theme props floating in the page gutters beside the hero (wide
// screens only, where the gutters exist and can't cover the copy).
function FloatingProp({ art, className, alt = false }: { art: ThemeImage; className: string; alt?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={art.src}
      alt=""
      width={art.w}
      height={art.h}
      draggable={false}
      className={`pointer-events-none absolute -z-10 hidden h-auto select-none xl:block ${alt ? "atlas-float-alt" : "atlas-float"} ${className}`}
    />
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
    <section aria-labelledby="atlas-title" className="relative isolate overflow-hidden" style={{ background: THEME.sky.hero }}>
      {/* Start the trail at a random point of its lap on every visit: set
          before the first paint (this script runs while the page loads), so
          the scene never jumps. Client-side visits are handled by
          RandomTrailStart. */}
      <script
        dangerouslySetInnerHTML={{
          __html: `document.documentElement.style.setProperty("--trail-start","-"+(Math.random()*${LOOP_SECONDS}).toFixed(1)+"s")`,
        }}
      />
      <RandomTrailStart lapSeconds={LOOP_SECONDS} />
      <TrailBackdrop fit="slice" className="lg:hidden" />
      <TrailBackdrop fit="meet" className="hidden lg:block" />
      <FloatingProp art={THEME.props.dna} className="left-6 top-[22%] w-16 2xl:left-16 2xl:w-20" />
      <FloatingProp art={THEME.props.crystal} className="left-8 top-[56%] w-12 2xl:left-20 2xl:w-14" alt />
      <FloatingProp art={THEME.props.heart} className="right-6 top-[20%] w-12 2xl:right-16 2xl:w-16" alt />
      <FloatingProp art={THEME.props.mushroom} className="right-8 top-[54%] w-12 2xl:right-20 2xl:w-14" />

      <div className="mx-auto grid min-h-[calc(100svh-4rem)] max-w-6xl grid-cols-1 items-center gap-12 px-4 pb-44 pt-8 sm:px-6 sm:pb-56 lg:h-[calc(100svh-4rem)] lg:min-h-[600px] lg:grid-cols-2 lg:gap-8 lg:px-8 lg:pb-[calc((100svh-4rem)*0.28)]">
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
            className="atlas-rise font-display mt-5 text-7xl sm:text-8xl font-bold tracking-[0.14em] text-[#f3ecd9]"
            style={{ animationDelay: "0.1s", textShadow: "0 4px 24px rgba(0,0,0,0.55)" }}
          >
            {ATLAS_HERO.title}
          </h1>
          <p className="atlas-rise mt-3 text-lg sm:text-xl italic text-brand-100" style={{ animationDelay: "0.2s" }}>
            “{ATLAS_HERO.tagline}”
          </p>
          {atlas && (
            <p
              className="atlas-rise mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-200 lg:mx-0"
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
              className="atlas-rise mt-8 flex items-center justify-center gap-8 lg:justify-start"
              style={{ animationDelay: "0.5s" }}
            >
              {[
                { value: atlas.category, label: "ครบทุกบท" },
                atlas.lessons > 0 ? { value: `${atlas.lessons}`, label: "บทเรียน" } : { value: "4", label: "เล่ม" },
                { value: `~${atlas.hours}`, label: "ชั่วโมง" },
              ].map((s) => (
                <div key={s.label}>
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="text-2xl font-bold text-[#f3ecd9]">{s.value}</dd>
                  <dd className="text-sm text-slate-300">{s.label}</dd>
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
        className="atlas-bob absolute bottom-4 left-1/2 flex h-11 w-11 -translate-x-1/2 items-center justify-center rounded-full text-white/80 hover:text-white"
        aria-label="เลื่อนไปที่คอร์สแนะนำ"
      >
        <ChevronDown className="h-6 w-6" />
      </a>
    </section>
  );
}
