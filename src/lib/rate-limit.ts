// Fixed-window rate limiter.
//
// `checkRateLimit` (use this in routes) counts in Upstash Redis when
// UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN (or the KV_REST_API_*
// names Vercel's Upstash integration sets) are present, so every serverless
// instance shares one counter. Without them, or if Redis is slow or down, it
// falls back to the in-memory `rateLimit` below: each instance then counts on
// its own and a cold start resets it, which still blunts bursts from one
// client. Failing open is deliberate: a Redis outage must not lock students
// out of their lessons or block payments.

type Bucket = { count: number; resetAt: number };

const store = new Map<string, Bucket>();

// Opportunistically drop expired buckets so the map can't grow without bound.
function sweep(now: number) {
  if (store.size < 5000) return;
  for (const [key, b] of store) {
    if (b.resetAt <= now) store.delete(key);
  }
}

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  resetAt: number; // epoch ms when the window resets
  retryAfter: number; // seconds until reset (0 when ok)
};

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    store.set(key, { count: 1, resetAt });
    return { ok: true, remaining: limit - 1, resetAt, retryAfter: 0 };
  }

  if (existing.count >= limit) {
    return {
      ok: false,
      remaining: 0,
      resetAt: existing.resetAt,
      retryAfter: Math.ceil((existing.resetAt - now) / 1000),
    };
  }

  existing.count += 1;
  return {
    ok: true,
    remaining: limit - existing.count,
    resetAt: existing.resetAt,
    retryAfter: 0,
  };
}

// Best-effort client IP from common proxy headers (Vercel sets x-forwarded-for).
export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

const REDIS_TIMEOUT_MS = 800;

function redisConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url: url.replace(/\/+$/, ""), token } : null;
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  const redis = redisConfig();
  if (!redis) return rateLimit(key, limit, windowMs);

  const now = Date.now();
  const window = Math.floor(now / windowMs);
  const resetAt = (window + 1) * windowMs;
  const redisKey = `rl:${key}:${window}`;
  try {
    // One round trip: bump this window's counter and let it expire with the
    // window (plus a second of slack for clock skew).
    const res = await fetch(`${redis.url}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${redis.token}`, "Content-Type": "application/json" },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["PEXPIRE", redisKey, String(windowMs + 1000)],
      ]),
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`upstash ${res.status}`);
    const data = (await res.json()) as { result?: unknown; error?: string }[];
    const count = Number(data?.[0]?.result);
    if (!Number.isFinite(count)) throw new Error(data?.[0]?.error || "upstash bad reply");
    if (count > limit) {
      return { ok: false, remaining: 0, resetAt, retryAfter: Math.max(1, Math.ceil((resetAt - now) / 1000)) };
    }
    return { ok: true, remaining: limit - count, resetAt, retryAfter: 0 };
  } catch (e) {
    console.warn("[rate-limit] Redis unavailable, counting in memory:", (e as Error).message);
    return rateLimit(key, limit, windowMs);
  }
}
