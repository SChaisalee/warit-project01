import { describe, expect, it } from "vitest";
import { newerOpened, resumeIndex } from "./resume";

const lessons = ["a", "b", "c", "d"].map((id) => ({ id }));
const done = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, true as const]));
const at = (id: string, t = 0) => ({ id, at: t });

describe("resumeIndex", () => {
  it("starts at the first lesson", () => expect(resumeIndex(lessons, {}, null)).toBe(0));
  it("returns to the last opened lesson, even with earlier ones unfinished", () =>
    expect(resumeIndex(lessons, {}, at("c"))).toBe(2));
  it("moves on once the last opened lesson is finished", () =>
    expect(resumeIndex(lessons, done("b", "c"), at("b"))).toBe(3));
  it("goes back for skipped lessons after the end", () =>
    expect(resumeIndex(lessons, done("a", "d"), at("d"))).toBe(1));
  it("uses the first unfinished lesson when the last one is gone", () =>
    expect(resumeIndex(lessons, done("a"), at("deleted"))).toBe(1));
  it("is null when all is finished or there are no lessons", () => {
    expect(resumeIndex(lessons, done("a", "b", "c", "d"), at("b"))).toBeNull();
    expect(resumeIndex([], {}, null)).toBeNull();
  });
});

describe("newerOpened", () => {
  it("takes whichever exists", () => {
    expect(newerOpened(null, at("s", 1))?.id).toBe("s");
    expect(newerOpened(at("l", 1), null)?.id).toBe("l");
    expect(newerOpened(null, null)).toBeNull();
  });
  it("prefers another device used later, not the save made on leaving a lesson", () => {
    expect(newerOpened(at("l", 1000), at("s", 60_000))?.id).toBe("s");
    expect(newerOpened(at("l", 1000), at("s", 1200))?.id).toBe("l");
  });
});
