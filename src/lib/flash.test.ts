import { describe, expect, it } from "vitest";
import {
  buildFlashRows,
  extractTrackingRows,
  FLASH_COLUMNS,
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

const BOOK = { course_id: 10, book_title: "ชุดหนังสือ BIO Atlas 4 เล่ม", book_qty: 1 };
const PARCELS = new Map([[10, { weight_kg: 0.8, width_cm: 21, length_cm: 30, height_cm: 3 }]]);
const col = (name: (typeof FLASH_COLUMNS)[number]) => FLASH_COLUMNS.indexOf(name);

describe("buildFlashRows", () => {
  it("fills Flash's columns in order", () => {
    const { rows, tooLong } = buildFlashRows(
      [{ id: ID_A, shipping_address: addr({ note: "ฝากป้อมยาม" }), order_items: [BOOK] }],
      PARCELS
    );
    expect(tooLong).toEqual([]);
    expect(rows[0]).toHaveLength(28);
    expect(rows[0]).toEqual([
      "WB-1A2B3C4D",
      "คุณสมชาย ใจดี",
      "123/45 หมู่บ้านสุขใจ ซ.ลาดพร้าว 101 คลองเจ้าคุณสิงห์ วังทองหลาง กรุงเทพมหานคร",
      "10310",
      "0812345678",
      "",
      1,
      "",
      "ชุดหนังสือ BIO Atlas 4 เล่ม|0.8 กก.|-|1",
      "",
      "",
      "",
      "",
      "สื่อบันเทิง",
      0.8,
      30,
      21,
      3,
      "N",
      "N",
      "",
      "N",
      "N",
      "Standard",
      "payment by sender",
      "ฝากป้อมยาม",
      "",
      "",
    ]);
  });

  it("sums weight for several copies and leaves the size blank", () => {
    const { rows } = buildFlashRows(
      [{ id: ID_A, shipping_address: addr(), order_items: [{ ...BOOK, book_qty: 2 }, { course_id: 1, book_title: null, book_qty: 0 }] }],
      PARCELS
    );
    expect(rows[0][col("Weight_kg")]).toBe(1.6);
    expect(rows[0].slice(col("Length"), col("Height") + 1)).toEqual(["", "", ""]);
    expect(rows[0][col("Item description1")]).toBe("ชุดหนังสือ BIO Atlas 4 เล่ม|0.8 กก.|-|2");
  });

  it("lists each book and keeps the separator out of titles", () => {
    const { rows } = buildFlashRows(
      [{ id: ID_A, shipping_address: addr(), order_items: [{ ...BOOK, book_title: "เล่ม 1|2" }, { course_id: 7, book_title: null, book_qty: 1 }] }],
      PARCELS
    );
    expect(rows[0].slice(col("Item description1"), col("Item description3"))).toEqual([
      "เล่ม 1 2|0.8 กก.|-|1",
      "หนังสือเรียน|0.5 กก.|-|1",
    ]);
  });

  it("names orders whose text is too long for Flash, and never cuts an address", () => {
    const { rows, tooLong } = buildFlashRows(
      [
        { id: ID_A, shipping_address: addr({ note: "ก".repeat(81), recipient_name: "ข".repeat(51) }), order_items: [BOOK] },
        { id: ID_B, shipping_address: addr({ address_line: "ค".repeat(300) }), order_items: [BOOK] },
      ],
      PARCELS
    );
    expect(tooLong).toEqual(["WB-1A2B3C4D", "WB-9F8E7D6C"]);
    expect(rows[0][col("Remark")]).toHaveLength(80);
    expect(rows[0][col("Consignee_name")]).toHaveLength(50);
    expect(String(rows[1][col("Address")])).toMatch(/กรุงเทพมหานคร$/);
  });
});

// One row of Flash's sheet with only the cells the matching reads.
const line = (ref: string, name: string, phone: string, ...extra: string[]) => {
  const cells = Array<string>(FLASH_COLUMNS.length).fill("");
  cells[col("Customer_order_number")] = ref;
  cells[col("Consignee_name")] = name;
  cells[col("Phone_number")] = phone;
  return [...cells, ...extra];
};

const header = [...FLASH_COLUMNS, "Tracking No."];
const candidates: Candidate[] = [
  { id: ID_A, recipient_name: "คุณสมชาย ใจดี", phone: "0812345678", shipping_status: "packing", tracking_number: null },
  { id: ID_B, recipient_name: "สมหญิง รักเรียน", phone: "0898765432", shipping_status: "packing", tracking_number: null },
];

describe("extract + match", () => {
  it("matches by our reference, then by name + phone", () => {
    const sheet = [
      header,
      line("กรุณา\nPlease do not adjust the headers to ensure", "", "", ""), // Flash's row 2
      line("WB-1A2B3C4D", "คุณสมชาย ใจดี", "0812345678", "TH0001AAA1"),
      line("", "นางสาวสมหญิง  รักเรียน", "089-876-5432", "th0002bbb2"),
      line("", "", "", ""),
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
      [...FLASH_COLUMNS, ""],
      line("WB-1A2B3C4D", "คุณสมชาย ใจดี", "0812345678", "TH0001AAA1"),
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
      line("WB-1A2B3C4D", "คุณสมชาย ใจดี", "0812345678", "TH0001AAA1"),
      line("", "ไม่มีในระบบ", "0800000000", "TH0003CCC3"),
      line("", "สมหญิง รักเรียน", "0898765432", ""),
      line("WB-9F8E7D6C", "สมหญิง รักเรียน", "0898765432", "TH0004DDD4"),
      line("WB-9F8E7D6C", "สมหญิง รักเรียน", "0898765432", "TH0005EEE5"),
    ];
    const res = matchTrackingRows(extractTrackingRows(sheet).rows, shipped);
    expect(res.map((r) => r.status)).toEqual(["conflict", "not_found", "invalid_tracking", "ready", "duplicate"]);
  });

  it("reports a file without a tracking column", () => {
    const { error } = extractTrackingRows([[...FLASH_COLUMNS], ["1", "a", "b"]]);
    expect(error).not.toBeNull();
  });

  it("never mistakes the order number column for tracking numbers", () => {
    const sheet = [
      [...FLASH_COLUMNS],
      line("ORD-2026-001", "คุณสมชาย ใจดี", "0812345678"),
      line("WB-9F8E7D6C", "สมหญิง รักเรียน", "0898765432"),
    ];
    expect(extractTrackingRows(sheet).error).not.toBeNull();
  });
});
