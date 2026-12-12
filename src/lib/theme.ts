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

  // The hero planet: its surface texture and the landmarks standing on it.
  planet: {
    forestTile: img("forest-tile", 512, 512),
    landmarks: [
      img("land-cell", 400, 266),
      img("land-heart", 400, 315),
      img("land-ruins", 400, 287),
      img("land-mushrooms", 400, 438),
      img("land-skull", 400, 348),
      img("land-vine", 400, 433),
      img("land-ribcage", 400, 341),
    ],
    river: "#9fc4d4",
    rim: "#14161f",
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
