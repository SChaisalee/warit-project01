import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { rateLimit, clientIp, checkRateLimit } from "./rate-limit";

describe("rateLimit", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("allows requests up to the limit then blocks", () => {
    const key = `test-${Math.random()}`;
    for (let i = 0; i < 3; i++) {
      expect(rateLimit(key, 3, 1000).ok).toBe(true);
    }
    const blocked = rateLimit(key, 3, 1000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
  });

  it("tracks remaining count", () => {
    const key = `rem-${Math.random()}`;
    expect(rateLimit(key, 5, 1000).remaining).toBe(4);
    expect(rateLimit(key, 5, 1000).remaining).toBe(3);
  });

  it("keeps separate counters per key", () => {
    const a = `a-${Math.random()}`;
    const b = `b-${Math.random()}`;
    rateLimit(a, 1, 1000);
    expect(rateLimit(a, 1, 1000).ok).toBe(false);
    expect(rateLimit(b, 1, 1000).ok).toBe(true);
  });

  it("resets after the window elapses", () => {
    const key = `win-${Math.random()}`;
    rateLimit(key, 1, 1000);
    expect(rateLimit(key, 1, 1000).ok).toBe(false);
    vi.advanceTimersByTime(1001);
    expect(rateLimit(key, 1, 1000).ok).toBe(true);
  });
});

describe("clientIp", () => {
  it("reads the first IP from x-forwarded-for", () => {
    const req = new Request("https://x.test", {
      headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" },
    });
    expect(clientIp(req)).toBe("1.2.3.4");
  });

  it("falls back to 'unknown' when no IP header is present", () => {
    expect(clientIp(new Request("https://x.test"))).toBe("unknown");
  });
});

describe("checkRateLimit", () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("counts in memory when Redis isn't configured", async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const key = `mem-${Math.random()}`;
    expect((await checkRateLimit(key, 1, 60_000)).ok).toBe(true);
    expect((await checkRateLimit(key, 1, 60_000)).ok).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("uses the shared Redis counter when configured", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example/";
    process.env.UPSTASH_REDIS_REST_TOKEN = "t";
    let count = 0;
    const fetchSpy = vi.fn(async (_url: string, init: RequestInit) => {
      const cmds = JSON.parse(String(init.body)) as string[][];
      expect(cmds[0][0]).toBe("INCR");
      expect(cmds[0][1]).toMatch(/^rl:shared:\d+$/);
      expect(cmds[1][0]).toBe("PEXPIRE");
      count += 1;
      return new Response(JSON.stringify([{ result: count }, { result: 1 }]));
    });
    vi.stubGlobal("fetch", fetchSpy);
    expect(await checkRateLimit("shared", 2, 60_000)).toMatchObject({ ok: true, remaining: 1 });
    expect(await checkRateLimit("shared", 2, 60_000)).toMatchObject({ ok: true, remaining: 0 });
    const blocked = await checkRateLimit("shared", 2, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
    expect(fetchSpy.mock.calls[0][0]).toBe("https://redis.example/pipeline");
  });

  it("falls back to memory when Redis fails", async () => {
    process.env.KV_REST_API_URL = "https://redis.example";
    process.env.KV_REST_API_TOKEN = "t";
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => new Response("down", { status: 500 })));
    const key = `fail-${Math.random()}`;
    expect((await checkRateLimit(key, 1, 60_000)).ok).toBe(true);
    expect((await checkRateLimit(key, 1, 60_000)).ok).toBe(false);
  });
});
