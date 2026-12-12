// Site art theme. Every decorative picture on the site comes from here, so a
// future re-skin only swaps the files in /public/theme and the values below:
// page layout, fonts, text and buttons never change with the theme.
//
// Current theme: the pixel-art biology map (same world as the learn-page
// journey map). Night sky at the top of the home page, light pages below.

const ART_DIR = "/theme";
const art = (name: string) => `${ART_DIR}/${name}.webp`;

export type ThemeImage = { src: string; w: number; h: number };
const img = (name: string, w: number, h: number): ThemeImage => ({ src: art(name), w, h });

export const THEME = {
  // Backgrounds. `hero`: the home hero's night sky (painted on the hero
  // itself, so it always covers the hero's full height), easing into the
  // light page background at its bottom edge (fades to transparent). `page`: every page's light
  // background, so headings keep their usual dark text.
  sky: {
    hero: "linear-gradient(180deg, #12141c 0%, #161a25 40%, #1e2534 72%, #2c3a44 86%, rgb(44 58 68 / 0) 100%)",
    page: "linear-gradient(180deg, #dce8e0 0px, #e5eee6 420px, #edf3eb 900px, #f1f5ee 1700px)",
  },

  clouds: [img("cloud-1", 520, 201), img("cloud-2", 520, 223), img("cloud-3", 400, 198)],

  // Small things floating beside the hero book.
  props: {
    mushroom: img("prop-mushroom", 192, 224),
    crystal: img("prop-crystal", 192, 218),
    dna: img("prop-dna", 192, 207),
    heart: img("prop-heart", 192, 274),
  },

  // The home hero's side-scrolling trail. Each zone has three layers that
  // slide past at different speeds (far slow, mid medium, ground fast); zones
  // play in order and loop. Every layer is seamless left-to-right. The line
  // values are pixel rows in the source image, used to stack the layers:
  // far `groundY` = the flat line its scenery rests on, mid `baseY` = where
  // its objects stand, ground `grassY` = top of the grass and `feetY` = where
  // the explorer's feet go on the path.
  trail: {
    lines: { groundY: 384, baseY: 304, grassY: 68, feetY: 128 },
    // Study order, same as the learn-page map.
    zones: ["forest", "cell", "plants", "bones", "mushroom", "ruins"].map((name) => ({
      name,
      far: img(`zone-${name}-far`, 1920, 480),
      mid: img(`zone-${name}-mid`, 1920, 400),
      ground: img(`zone-${name}-ground`, 1920, 240),
    })),
  },

  explorer: {
    // 4-frame walk cycle, frames side by side (126 × 200 each).
    walk: { src: art("explorer-walk"), frameW: 126, frameH: 200, frames: 4 },
    wave: img("explorer-wave", 227, 320),
    read: img("explorer-read", 210, 320),
    cheer: img("explorer-cheer", 232, 320),
    lost: img("explorer-lost", 212, 320),
  },

  // Strip that closes every page above the footer. Repeats sideways; its
  // bottom ~17% is the footer colour (brand-900) so the two join seamlessly.
  forestStrip: img("forest-strip", 1422, 320),

  // Bottom of the login / sign-up side panel.
  loginScene: img("login-scene", 1440, 883),
} as const;
