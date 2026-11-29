import { describe, expect, it } from "vitest";
import { buildLines, orderTotal, type CourseBook } from "./books";

const atlasBook: CourseBook = {
  course_id: 10,
  title: "หนังสือ ATLAS",
  description: "",
  cover_url: null,
  price: 250,
  is_available: true,
};

describe("buildLines / orderTotal", () => {
  const courses = [{ id: 10, title: "ATLAS", price: 990 }];

  it("charges the course only when no book is chosen", () => {
    const r = buildLines(courses, new Set(), new Map([[10, atlasBook]]));
    expect(r.ok && orderTotal(r.lines)).toBe(990);
  });

  it("adds the server-side book price when the book is chosen", () => {
    const r = buildLines(courses, new Set([10]), new Map([[10, atlasBook]]));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(orderTotal(r.lines)).toBe(1240);
    expect(r.lines[0].book).toEqual({ title: "หนังสือ ATLAS", price: 250, qty: 1 });
  });

  it("refuses a book that doesn't exist or isn't on sale", () => {
    expect(buildLines(courses, new Set([10]), new Map())).toEqual({ ok: false, unavailableBookFor: 10 });
    const hidden = new Map([[10, { ...atlasBook, is_available: false }]]);
    expect(buildLines(courses, new Set([10]), hidden)).toEqual({ ok: false, unavailableBookFor: 10 });
  });

  it("prices books per course in a multi-course order", () => {
    const two = [...courses, { id: 101, title: "คณิต", price: 500 }];
    const books = new Map([
      [10, atlasBook],
      [101, { ...atlasBook, course_id: 101, title: "หนังสือคณิต", price: 300 }],
    ]);
    const r = buildLines(two, new Set([101]), books);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lines[0].book).toBeNull();
    expect(r.lines[1].book?.price).toBe(300);
    expect(orderTotal(r.lines)).toBe(990 + 500 + 300);
  });
});
