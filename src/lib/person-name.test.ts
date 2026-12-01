import { describe, expect, it } from "vitest";
import { cleanNamePart, hasNameParts, splitThaiFullName, validateNameParts } from "./person-name";

describe("validateNameParts", () => {
  it("trims and collapses spaces", () => {
    expect(validateNameParts({ first_name: "  สมชาย ", last_name: "ใจ  ดี" })).toEqual({
      ok: true,
      value: { first_name: "สมชาย", last_name: "ใจ ดี" },
    });
  });

  it("requires both parts", () => {
    const r = validateNameParts({ first_name: " ", last_name: "" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["first_name", "last_name"]);
  });

  it("rejects over-long parts", () => {
    const r = validateNameParts({ first_name: "ก".repeat(61), last_name: "ข" });
    expect(r.ok).toBe(false);
  });

  it("strips control characters", () => {
    expect(cleanNamePart("สม\u0000ชาย\n")).toBe("สมชาย");
  });
});

describe("splitThaiFullName", () => {
  it("splits a Thai name at the first space", () => {
    expect(splitThaiFullName("สมชาย ใจดี")).toEqual({ first_name: "สมชาย", last_name: "ใจดี" });
  });

  it("ignores non-Thai names (e.g. from Google)", () => {
    expect(splitThaiFullName("Somchai Jaidee")).toEqual({ first_name: "", last_name: "" });
  });

  it("handles empty input", () => {
    expect(splitThaiFullName(null)).toEqual({ first_name: "", last_name: "" });
  });
});

describe("hasNameParts", () => {
  it("needs both parts", () => {
    expect(hasNameParts({ first_name: "ก", last_name: "ข" })).toBe(true);
    expect(hasNameParts({ first_name: "ก", last_name: null })).toBe(false);
    expect(hasNameParts(null)).toBe(false);
  });
});
