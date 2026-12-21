// Signed links for the video CDN Worker (workers/video-cdn). Pure, so the
// signature format is tested against the Worker's check.
import { createHmac } from "node:crypto";

export function encodeKey(key: string): string {
  return key.split("/").map(encodeURIComponent).join("/");
}

/** https://<cdn>/<key>?exp=<unix s>&sig=<hex HMAC-SHA256(secret, "key\nexp")> */
export function signVideoCdnUrl(
  baseUrl: string,
  secret: string,
  key: string,
  expiresInSeconds: number,
  now = Date.now()
): string {
  const exp = Math.floor(now / 1000) + expiresInSeconds;
  const sig = createHmac("sha256", secret).update(`${key}\n${exp}`).digest("hex");
  return `${baseUrl.replace(/\/+$/, "")}/${encodeKey(key)}?exp=${exp}&sig=${sig}`;
}
