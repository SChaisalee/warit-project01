import { describe, expect, it } from "vitest";
import { webcrypto } from "node:crypto";
import { encodeKey, signVideoCdnUrl } from "./video-cdn-sign";

// The Worker checks the signature with Web Crypto; do the same here.
async function workerAccepts(url: string, secret: string): Promise<boolean> {
  const u = new URL(url);
  const key = decodeURIComponent(u.pathname.slice(1));
  const exp = u.searchParams.get("exp");
  const sig = u.searchParams.get("sig") ?? "";
  const k = await webcrypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const bytes = new Uint8Array(sig.match(/../g)!.map((h) => parseInt(h, 16)));
  return webcrypto.subtle.verify("HMAC", k, bytes, new TextEncoder().encode(`${key}\n${exp}`));
}

describe("video CDN links", () => {
  const now = Date.UTC(2026, 11, 21, 0, 0, 0);

  it("signs key + expiry so the Worker accepts it", async () => {
    const url = signVideoCdnUrl("https://video.example.test/", "s3cret", "course-101/lesson-1.mp4", 3600, now);
    expect(url).toMatch(/^https:\/\/video\.example\.test\/course-101\/lesson-1\.mp4\?exp=\d+&sig=[0-9a-f]{64}$/);
    expect(new URL(url).searchParams.get("exp")).toBe(String(now / 1000 + 3600));
    expect(await workerAccepts(url, "s3cret")).toBe(true);
    expect(await workerAccepts(url, "other")).toBe(false);
  });

  it("a signature does not carry over to another key", async () => {
    const url = signVideoCdnUrl("https://v.test", "s", "course-101/a.mp4", 60, now);
    expect(await workerAccepts(url.replace("/a.mp4", "/b.mp4"), "s")).toBe(false);
  });

  it("encodes each path segment but keeps the slashes", () => {
    expect(encodeKey("course-1/บท 1.mp4")).toBe("course-1/%E0%B8%9A%E0%B8%97%201.mp4");
  });
});
