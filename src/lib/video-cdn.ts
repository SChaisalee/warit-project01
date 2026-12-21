// Playback link for a video in R2. With VIDEO_CDN_URL + VIDEO_TOKEN_SECRET set
// (Vercel env), videos go through the Cloudflare Worker at the CDN domain and
// are cached at the edge; without them, a plain R2 presigned link as before.
import { presignDownloadUrl } from "./r2-server";
import { signVideoCdnUrl } from "./video-cdn-sign";

export async function videoPlaybackUrl(key: string, expiresInSeconds = 60 * 60): Promise<string> {
  const base = process.env.VIDEO_CDN_URL;
  const secret = process.env.VIDEO_TOKEN_SECRET;
  if (base && secret) return signVideoCdnUrl(base, secret, key, expiresInSeconds);
  return presignDownloadUrl(key, expiresInSeconds);
}
