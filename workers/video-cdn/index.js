// Cloudflare Worker: serves course videos from R2 through Cloudflare's edge
// cache, at https://video.waritbiology.com/<r2 key>?exp=<unix s>&sig=<hex>.
//
// The site signs each link (src/lib/video-cdn.ts) after its own access check:
// sig = HMAC-SHA256(VIDEO_TOKEN_SECRET, "<key>\n<exp>"). This Worker only
// checks that signature and the expiry, so a link works for one key and dies
// at exp, like the R2 presigned links it replaces.
//
// The cache is keyed by the R2 key alone (no query string), so every student
// shares one cached copy. The first request for a video that starts at byte 0
// streams from R2 and, in the background, stores the whole file in the edge
// cache; later requests (any byte range) are answered from the cache.
//
// Bindings: BUCKET (R2 bucket warit-videos), secret VIDEO_TOKEN_SECRET,
// var ALLOWED_ORIGINS (comma-separated, for CORS).

// Workers' Cache API stores objects up to 512 MB; bigger files stream from R2.
const MAX_CACHE_BYTES = 500 * 1024 * 1024;
const EDGE_TTL_SECONDS = 30 * 24 * 60 * 60;

const worker = {
  async fetch(request, env, ctx) {
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "GET" && request.method !== "HEAD") {
      return text("method_not_allowed", 405, cors);
    }

    const url = new URL(request.url);
    let key;
    try {
      key = decodeURIComponent(url.pathname.slice(1));
    } catch {
      return text("not_found", 404, cors);
    }
    if (!key || key.includes("..")) return text("not_found", 404, cors);

    const exp = Number(url.searchParams.get("exp"));
    const sig = url.searchParams.get("sig") || "";
    if (!Number.isInteger(exp) || exp < Math.floor(Date.now() / 1000)) return text("expired", 403, cors);
    if (!env.VIDEO_TOKEN_SECRET || !(await validSig(env.VIDEO_TOKEN_SECRET, key, exp, sig))) {
      return text("bad_signature", 403, cors);
    }

    const cache = caches.default;
    const cacheKey = new Request(`${url.origin}/${encodeKey(key)}`, { method: "GET" });
    const range = request.headers.get("range");

    // Cached? The Cache API answers a Range request with a 206 by itself.
    const cached = await cache.match(range ? new Request(cacheKey, { headers: { range } }) : cacheKey);
    if (cached) return withHeaders(cached, cors, "HIT", request.method);

    if (request.method === "HEAD") {
      const head = await env.BUCKET.head(key);
      if (!head) return text("not_found", 404, cors);
      return new Response(null, { status: 200, headers: objectHeaders(head, head.size, cors, "MISS") });
    }

    const obj = await env.BUCKET.get(key, range ? { range: request.headers } : undefined);
    if (!obj) return text("not_found", 404, cors);

    // Fill the cache with the whole file when a player starts from the top.
    const startsAtZero = !range || /^bytes=0-/.test(range.trim());
    if (startsAtZero && obj.size <= MAX_CACHE_BYTES) {
      ctx.waitUntil(fillCache(env, cache, cacheKey, key));
    }

    if (!range || !obj.range) {
      return new Response(obj.body, { status: 200, headers: objectHeaders(obj, obj.size, cors, "MISS") });
    }
    const { start, end } = rangeBounds(obj.range, obj.size);
    if (start >= obj.size) {
      return text("range_not_satisfiable", 416, { ...cors, "Content-Range": `bytes */${obj.size}` });
    }
    const headers = objectHeaders(obj, end - start + 1, cors, "MISS");
    headers.set("Content-Range", `bytes ${start}-${end}/${obj.size}`);
    return new Response(obj.body, { status: 206, headers });
  },
};

export default worker;

async function fillCache(env, cache, cacheKey, key) {
  const full = await env.BUCKET.get(key);
  if (!full) return;
  const headers = objectHeaders(full, full.size, {}, null);
  headers.set("Cache-Control", `public, max-age=${EDGE_TTL_SECONDS}`);
  await cache.put(cacheKey, new Response(full.body, { status: 200, headers }));
}

function objectHeaders(obj, length, cors, cacheState) {
  const headers = new Headers(cors);
  obj.writeHttpMetadata(headers);
  headers.set("Content-Length", String(length));
  headers.set("Accept-Ranges", "bytes");
  headers.set("ETag", obj.httpEtag);
  // The link itself expires; browsers may keep what they already fetched.
  headers.set("Cache-Control", "private, max-age=3600");
  if (cacheState) headers.set("X-Video-Cache", cacheState);
  return headers;
}

function withHeaders(res, cors, cacheState, method) {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(cors)) headers.set(k, v);
  headers.set("Cache-Control", "private, max-age=3600");
  headers.set("X-Video-Cache", cacheState);
  return new Response(method === "HEAD" ? null : res.body, { status: res.status, headers });
}

function rangeBounds(r, size) {
  if (r.suffix !== undefined) return { start: Math.max(0, size - r.suffix), end: size - 1 };
  const start = r.offset ?? 0;
  const end = r.length !== undefined ? Math.min(size - 1, start + r.length - 1) : size - 1;
  return { start, end };
}

function corsHeaders(request, env) {
  const origin = request.headers.get("origin");
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Range",
    "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, ETag",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function text(body, status, headers) {
  return new Response(body, { status, headers: { ...headers, "Content-Type": "text/plain" } });
}

export function encodeKey(key) {
  return key.split("/").map(encodeURIComponent).join("/");
}

async function validSig(secret, key, exp, sig) {
  if (!/^[0-9a-f]{64}$/.test(sig)) return false;
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) bytes[i] = parseInt(sig.slice(i * 2, i * 2 + 2), 16);
  // crypto.subtle.verify compares in constant time.
  return crypto.subtle.verify("HMAC", cryptoKey, bytes, new TextEncoder().encode(`${key}\n${exp}`));
}
