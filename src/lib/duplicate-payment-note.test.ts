import { describe, expect, it } from "vitest";
import { duplicateNote, type EarlierLine, type PaidLine } from "./duplicate-payment-note";

const course = (over: Partial<PaidLine> = {}): PaidLine => ({
  course_id: 102,
  course_title: "TEST 2",
  book_only: false,
  book_qty: 0,
  ...over,
});
const earlier = (over: Partial<EarlierLine> = {}): EarlierLine => ({
  order_id: "e0f3e78f-0000-0000-0000-000000000000",
  paid_at: "2026-12-19T14:35:14Z",
  shipping_status: null,
  course_id: 102,
  book_only: false,
  book_qty: 0,
  ...over,
});

describe("duplicateNote", () => {
  it("is null for a first purchase", () => {
    expect(duplicateNote([course()], [])).toBeNull();
  });

  it("flags a course paid again (course only, then course + book)", () => {
    expect(duplicateNote([course({ book_qty: 1 })], [earlier()])).toBe(
      "จ่ายซ้ำ: คอร์ส TEST 2 (จ่ายแล้วในออเดอร์ #e0f3e78f)"
    );
  });

  it("names the first earlier order", () => {
    const later = earlier({ order_id: "bbbbbbbb-1", paid_at: "2026-12-19T15:00:00Z" });
    const first = earlier({ order_id: "aaaaaaaa-1", paid_at: "2026-12-19T10:00:00Z" });
    expect(duplicateNote([course()], [later, first])).toContain("#aaaaaaaa");
  });

  it("ignores other courses", () => {
    expect(duplicateNote([course()], [earlier({ course_id: 101 })])).toBeNull();
  });

  it("does not count an earlier book-only line as owning the course", () => {
    expect(duplicateNote([course()], [earlier({ book_only: true, book_qty: 1 })])).toBeNull();
  });

  it("allows a book bought later when the course was bought without one", () => {
    expect(duplicateNote([course({ book_only: true, book_qty: 1 })], [earlier()])).toBeNull();
  });

  it("flags a book bought later when the student already has the book", () => {
    expect(
      duplicateNote([course({ book_only: true, book_qty: 1 })], [earlier({ book_qty: 1, shipping_status: "shipping" })])
    ).toBe("จ่ายซ้ำ: หนังสือ TEST 2 (จ่ายแล้วในออเดอร์ #e0f3e78f)");
  });

  it("allows a new book when the earlier book order was cancelled", () => {
    expect(
      duplicateNote([course({ book_only: true, book_qty: 1 })], [earlier({ book_qty: 1, shipping_status: "cancelled" })])
    ).toBeNull();
  });
});
