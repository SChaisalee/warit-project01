// Turns share-image.html into the picture shown for shared links.
//   node scripts/share-image/build.mjs
// Needs Edge or Chrome (set BROWSER=<path> if it isn't found). When the picture
// changes, also change the file name here and in src/lib/site.ts: LINE and
// Facebook keep the old picture for a name they have already seen.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";

const OUT = "public/share-bio-atlas.jpg";

const here = fileURLToPath(new URL(".", import.meta.url));
const browser = [
  process.env.BROWSER,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].find((p) => p && existsSync(p));
if (!browser) throw new Error("Edge or Chrome not found; set BROWSER=<path>");

const tmp = mkdtempSync(join(tmpdir(), "share-image-"));
const png = join(tmp, "shot.png");
try {
  execFileSync(browser, [
    "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
    `--user-data-dir=${join(tmp, "profile")}`, "--force-device-scale-factor=2",
    "--window-size=1200,900", "--virtual-time-budget=4000", `--screenshot=${png}`,
    pathToFileURL(join(here, "share-image.html")).href,
  ], { stdio: "ignore", timeout: 60_000 });
  const info = await sharp(png)
    .extract({ left: 0, top: 0, width: 2400, height: 1260 })
    .resize(1200, 630)
    .jpeg({ quality: 88 })
    .toFile(join(here, "../..", OUT));
  console.log(`${OUT}: ${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB`);
} finally {
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
