import { describe, expect, it } from "vitest";
import {
  buildFlashRows,
  extractTrackingRows,
  FLASH_HEADERS,
  matchTrackingRows,
  normalizeTracking,
  orderRef,
  refPrefixFromText,
  type Candidate,
} from "./flash";
import { EMPTY_SHIPPING } from "./shipping";

const ID_A = "1a2b3c4d-1111-4222-8333-444455556666";
const ID_B = "9f8e7d6c-1111-4222-8333-444455556666";

const addr = (over: Partial<typeof EMPTY_SHIPPING> = {}) => ({
  ...EMPTY_SHIPPING,
  recipient_name: "คุณสมชาย ใจดี",
  phone: "081-234-5678",
  address_line: "123/45 หมู่บ้านสุขใจ",
  street: "ซ.ลาดพร้าว 101",
  subdistrict: "คลองเจ้าคุณสิงห์",
  district: "วังทองหลาง",
  province: "กรุงเทพมหานคร",
  postal_code: "10310",
  ...over,
});

describe("order reference", () => {
  it("round-trips through the remark text", () => {
    expect(orderRef(ID_A)).toBe("WB-1A2B3C4D");
    expect(refPrefixFromText("WB-1A2B3C4D | ฝากป้อมยาม")).toBe("1a2b3c4d");
    expect(refPrefixFromText("ORD-2026-001")).toBeNull();
  });
});

describe("normalizeTracking", () => {
  it("uppercases and strips spaces", () => {
    expect(normalizeTracking(" th 0123 4567 89a ")).toBe("TH0123456789A");
  });
  it("rejects junk", () => {
    expect(normalizeTracking("")).toBeNull();
    expect(normalizeTracking("ไม่มี")).toBeNull();
    expect(normalizeTracking("ABCDEFGH")).toBeNull(); // no digit
    expect(normalizeTracking("=HYPERLINK(1)")).toBeNull();
  });
});

describe("buildFlashRows", () => {
  it("fills the template columns", () => {
    const rows = buildFlashRows(
      [{ id: ID_A, shipping_address: addr({ note: "ฝากป้อมยาม" }), order_items: [{ course_id: 10, book_qty: 1 }] }],
      new Map([[10, { weight_kg: 0.8, width_cm: 21, length_cm: 30, height_cm: 3 }]])
    );
    expect(rows[0]).toHaveLength(FLASH_HEADERS.length);
    expect(rows[0]).toEqual([
      1,
      "คุณสมชาย ใจดี",
      "0812345678",
      "123/45 หมู่บ้านสุขใจ ซ.ลาดพร้าว 101",
      "คลองเจ้าคุณสิงห์",
      "วังทองหลาง",
      "กรุงเทพมหานคร",
      "10310",
      "อื่นๆ",
      0.8,
      21,
      30,
      3,
      0,
      "WB-1A2B3C4D | ฝากป้อมยาม",
    ]);
  });
  it("sums weight for several copies and leaves the size blank", () => {
    const [row] = buildFlashRows(
      [{ id: ID_A, shipping_address: addr(), order_items: [{ course_id: 10, book_qty: 2 }, { course_id: 1, book_qty: 0 }] }],
      new Map([[10, { weight_kg: 0.8, width_cm: 21, length_cm: 30, height_cm: 3 }]])
    );
    expect(row[9]).toBe(1.6);
    expect(row.slice(10, 13)).toEqual(["", "", ""]);
    expect(row[14]).toBe("WB-1A2B3C4D");
  });
});

const header = [...FLASH_HEADERS, "Tracking No."];
const candidates: Candidate[] = [
  { id: ID_A, recipient_name: "คุณสมชาย ใจดี", phone: "0812345678", shipping_status: "packing", tracking_number: null },
  { id: ID_B, recipient_name: "สมหญิง รักเรียน", phone: "0898765432", shipping_status: "packing", tracking_number: null },
];

describe("extract + match", () => {
  it("matches by our reference, then by name + phone", () => {
    const sheet = [
      header,
      ["1", "คุณสมชาย ใจดี", "0812345678", "", "", "", "", "", "", "", "", "", "", "0", "WB-1A2B3C4D", "TH0001AAA1"],
      ["2", "นางสาวสมหญิง  รักเรียน", "089-876-5432", "", "", "", "", "", "", "", "", "", "", "0", "", "th0002bbb2"],
      ["3", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
    ];
    const { rows, error } = extractTrackingRows(sheet);
    expect(error).toBeNull();
    expect(rows).toHaveLength(2);
    const res = matchTrackingRows(rows, candidates);
    expect(res.map((r) => [r.status, r.orderId, r.matchedBy, r.tracking])).toEqual([
      ["ready", ID_A, "ref", "TH0001AAA1"],
      ["ready", ID_B, "name_phone", "TH0002BBB2"],
    ]);
  });

  it("finds an unlabelled tracking column at the end", () => {
    const sheet = [
      [...FLASH_HEADERS, ""],
      ["1", "คุณสมชาย ใจดี", "0812345678", "", "", "", "", "", "", "", "", "", "", "0", "WB-1A2B3C4D", "TH0001AAA1"],
    ];
    const { rows } = extractTrackingRows(sheet);
    expect(rows[0].tracking).toBe("TH0001AAA1");
  });

  it("flags problems instead of guessing", () => {
    const shipped: Candidate[] = [
      { ...candidates[0], shipping_status: "shipping", tracking_number: "TH9999" },
      candidates[1],
    ];
    const sheet = [
      header,
      ["1", "คุณสมชาย ใจดี", "0812345678", "", "", "", "", "", "", "", "", "", "", "0", "WB-1A2B3C4D", "TH0001AAA1"],
      ["2", "ไม่มีในระบบ", "0800000000", "", "", "", "", "", "", "", "", "", "", "0", "", "TH0003CCC3"],
      ["3", "สมหญิง รักเรียน", "0898765432", "", "", "", "", "", "", "", "", "", "", "0", "", ""],
      ["4", "สมหญิง รักเรียน", "0898765432", "", "", "", "", "", "", "", "", "", "", "0", "WB-9F8E7D6C", "TH0004DDD4"],
      ["5", "สมหญิง รักเรียน", "0898765432", "", "", "", "", "", "", "", "", "", "", "0", "WB-9F8E7D6C", "TH0005EEE5"],
    ];
    const res = matchTrackingRows(extractTrackingRows(sheet).rows, shipped);
    expect(res.map((r) => r.status)).toEqual(["conflict", "not_found", "invalid_tracking", "ready", "duplicate"]);
  });

  it("reports a file without a tracking column", () => {
    const { error } = extractTrackingRows([[...FLASH_HEADERS], ["1", "a", "b"]]);
    expect(error).not.toBeNull();
  });

  it("never mistakes the Remark column (order numbers) for tracking numbers", () => {
    const sheet = [
      [...FLASH_HEADERS],
      ["1", "คุณสมชาย ใจดี", "0812345678", "", "", "", "", "", "", "", "", "", "", "0", "ORD-2026-001"],
      ["2", "สมหญิง รักเรียน", "0898765432", "", "", "", "", "", "", "", "", "", "", "0", "WB-9F8E7D6C"],
    ];
    expect(extractTrackingRows(sheet).error).not.toBeNull();
  });
});
