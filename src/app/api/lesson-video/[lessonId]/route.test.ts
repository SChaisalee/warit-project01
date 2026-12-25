import { beforeEach, describe, expect, it, vi } from "vitest";

// Who may get a lesson's video link: owners once classes have started, admins
// and preview lessons always.
const db: Record<string, Record<string, unknown> | null> = {};
let signedIn = true;

vi.mock("@/lib/auth-server", () => ({
  authenticateRequest: async () => (signedIn ? { user: { id: "u1" } } : null),
  adminClient: () => ({
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        single: async () => ({ data: db[table], error: null }),
        maybeSingle: async () => ({ data: db[table], error: null }),
      };
      return q;
    },
  }),
}));
vi.mock("@/lib/video-cdn", () => ({ videoPlaybackUrl: async () => "https://video.test/signed" }));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: async () => ({ ok: true }),
  clientIp: () => "test",
}));
vi.mock("@/lib/preorder", () => ({ isPreorder: (id: number) => id === 10 }));

import { GET } from "./route";

const get = async () => {
  const res = await GET(new Request("https://site.test/"), { params: Promise.resolve({ lessonId: "l1" }) });
  return { status: res.status, body: await res.json() };
};

function lesson(courseId: number, isPreview = false) {
  db.lessons = { course_id: courseId, video_storage_key: "k.mp4", is_preview: isPreview };
}

describe("lesson-video access", () => {
  beforeEach(() => {
    signedIn = true;
    db.profiles = { is_admin: false };
    db.user_courses = { course_id: 1 };
  });

  it("makes owners wait until classes start", async () => {
    lesson(10);
    expect(await get()).toEqual({ status: 403, body: { error: "not_started" } });
  });

  it("gives owners the link once the course is running", async () => {
    lesson(102);
    expect((await get()).body.url).toBe("https://video.test/signed");
  });

  it("refuses non-owners and signed-out visitors", async () => {
    lesson(102);
    db.user_courses = null;
    expect((await get()).status).toBe(403);
    signedIn = false;
    expect((await get()).status).toBe(401);
  });

  it("lets admins watch before the start, and anyone watch previews", async () => {
    lesson(10);
    db.profiles = { is_admin: true };
    expect((await get()).status).toBe(200);
    lesson(10, true);
    signedIn = false;
    expect((await get()).status).toBe(200);
  });
});
