// Flash Express bulk-order file (out) and tracking result file (in).
// Pure functions only — the xlsx reading/writing lives in the API routes —
// so the column mapping and the matching rules are unit-tested.
import { CARRIER_LIMITS, carrierAddress, type ShippingAddress } from "./shipping";

// Columns A–AB of Flash's "Order Template" sheet (fp_waybill_template_th), in
// order. The workbook itself, with Flash's full three-language headers, is
// src/lib/flash-template.xlsx; these are the English parts of those headers.
export const FLASH_COLUMNS = [
  "Customer_order_number",
  "Consignee_name",
  "Address",
  "Postal_code",
  "Phone_number",
  "Phone_number2",
  "Number of parcels",
  "COD",
  "Item description1",
  "Item description2",
  "Item description3",
  "Item description4",
  "Item description5",
  "Item_type",
  "Weight_kg",
  "Length",
  "Width",
  "Height",
  "Flash_care",
  "Flash_care_plus",
  "Declared_value",
  "Box_shield",
  "Document return service",
  "Product_type",
  "Payment method",
  "Remark",
  "Delivery Preference_location note",
  "Delivery Preference_contact note",
] as const;

// Row 1 is the header and row 2 Flash's instructions; orders start on row 3.
export const FLASH_FIRST_ROW = 3;

// Values from the template's own drop-downs. Flash has no "books" choice in
// Thai: its English list calls this one "Books".
export const FLASH_ITEM_TYPE = "สื่อบันเทิง";
export const FLASH_PRODUCT_TYPE = "Standard";
export const FLASH_PAYMENT = "payment by sender"; // book prices include delivery

const ITEM_COLUMNS = 5;

// Our order reference, sent as Flash's customer order number: "WB-" + the first 8 hex
// digits of the order id (what the admin pages show as #XXXXXXXX).
export function orderRef(orderId: string): string {
  return `WB-${orderId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

// "WB-1A2B3C4D | ฝากป้อมยาม" → "1a2b3c4d" (id prefix), or null.
export function refPrefixFromText(text: string): string | null {
  const m = /WB-([0-9A-F]{8})\b/i.exec(text);
  return m ? m[1].toLowerCase() : null;
}

// Flash numbers look like "TH0123456789A"; accept letters, digits and '-'.
export function normalizeTracking(raw: string): string | null {
  const t = raw.replace(/\s+/g, "").toUpperCase();
  return /^[A-Z0-9-]{6,40}$/.test(t) && /\d/.test(t) ? t : null;
}

const digits = (s: string) => s.replace(/\D/g, "");
const normName = (s: string) =>
  s
    .replace(/^(คุณ|นาย|นางสาว|นาง|น\.ส\.|ด\.ช\.|ด\.ญ\.)\s*/u, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------
export type ExportOrder = {
  id: string;
  shipping_address: ShippingAddress;
  order_items: { course_id: number; book_title: string | null; book_qty: number }[];
};

export type ParcelSpec = { weight_kg: number; width_cm: number | null; length_cm: number | null; height_cm: number | null };

export type FlashCell = string | number;

// "ชื่อสินค้า|ขนาด/น้ำหนัก|สี|จำนวน", the order Flash asks for.
function itemDescription(title: string, weight: number, qty: number): string {
  const name = title.replace(/[|\s]+/g, " ").trim() || "หนังสือเรียน";
  return [name, `${round2(weight)} กก.`, "-", qty].join("|");
}

const round2 = (n: number) => Math.round(n * 100) / 100;

const cut = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

// `tooLong` lists the references of orders whose name, address or note is
// longer than Flash accepts, so the admin can check them before importing
// (the form refuses these now; addresses saved earlier may still have them).
// Names and notes are cut; an address never is (a cut address looks valid).
export function buildFlashRows(
  orders: ExportOrder[],
  parcels: Map<number, ParcelSpec>
): { rows: FlashCell[][]; tooLong: string[] } {
  const tooLong: string[] = [];
  const rows = orders.map((o) => {
    const a = o.shipping_address;
    const ref = orderRef(o.id);
    const books = o.order_items.filter((it) => it.book_qty > 0);
    const weightOf = (courseId: number) => parcels.get(courseId)?.weight_kg ?? 0.5;
    const weight = books.reduce((s, b) => s + weightOf(b.course_id) * b.book_qty, 0);
    // A size only makes sense for a single copy of a single book.
    const single = books.length === 1 && books[0].book_qty === 1 ? parcels.get(books[0].course_id) : undefined;

    const name = a.recipient_name.trim();
    const address = carrierAddress(a);
    const note = a.note?.trim() ?? "";
    if (name.length > CARRIER_LIMITS.name || address.length > CARRIER_LIMITS.address || note.length > CARRIER_LIMITS.note) tooLong.push(ref);

    const items = books.slice(0, ITEM_COLUMNS).map((b) => itemDescription(b.book_title ?? "", weightOf(b.course_id), b.book_qty));
    return [
      ref,
      cut(name, CARRIER_LIMITS.name),
      address,
      a.postal_code,
      digits(a.phone),
      "", // second phone number
      1,
      "", // COD: every order is already paid
      ...items,
      ...Array<string>(ITEM_COLUMNS - items.length).fill(""),
      FLASH_ITEM_TYPE,
      round2(Math.min(Math.max(weight, 0.1), 50)),
      single?.length_cm ?? "",
      single?.width_cm ?? "",
      single?.height_cm ?? "",
      "N", // Flash_care and Flash_care_plus: paid extras, off
      "N",
      "", // declared value
      "N", // Box_shield
      "N", // document return
      FLASH_PRODUCT_TYPE,
      FLASH_PAYMENT,
      cut(note, CARRIER_LIMITS.note),
      "", // delivery preferences: the recipient's own Flash settings apply
      "",
    ];
  });
  return { rows, tooLong };
}

// ---------------------------------------------------------------------------
// Import (Flash's result file: the same rows with the tracking number added)
// ---------------------------------------------------------------------------
export type TrackingRow = {
  line: number; // 1-based row number in the sheet
  name: string;
  phone: string;
  refPrefix: string | null;
  tracking: string | null;
  rawTracking: string;
  cancelled: boolean; // cancelled in Flash, so its number must not reach a student
};

const has = (cell: string, ...needles: string[]) => {
  const c = cell.toLowerCase();
  return needles.some((n) => c.includes(n));
};

export function findHeader(rows: string[][]): {
  headerIndex: number;
  name: number;
  phone: number;
  remark: number;
  tracking: number;
  status: number;
} | null {
  for (let r = 0; r < Math.min(rows.length, 20); r++) {
    const row = rows[r].map((c) => String(c ?? ""));
    // Flash's result file lists the sender before the recipient, so look for the
    // recipient's own columns first and never settle for the sender's.
    const pick = (exact: string[], loose: string[]) => {
      const i = row.findIndex((c) => has(c, ...exact));
      return i >= 0 ? i : row.findIndex((c) => has(c, ...loose) && !has(c, "ผู้ส่ง", "sender", "แอคเคาท์", "account"));
    };
    const name = pick(["ชื่อผู้รับ", "recipient name", "receiver name", "consignee"], ["ชื่อ"]);
    if (name < 0) continue;
    const phone = pick(["เบอร์ผู้รับ", "เบอร์โทรผู้รับ"], ["เบอร์", "phone", "โทร"]);
    const status = row.findIndex((c) => has(c, "order status", "สถานะออเดอร์"));
    const remark = row.findIndex((c) => has(c, "หมายเหตุ", "remark", "order id", "customer_order", "เลขออเดอร์"));
    let tracking = row.findIndex((c) =>
      has(c, "tracking", "เลขพัสดุ", "เลขติดตาม", "pno", "waybill", "awb", "หมายเลขพัสดุ")
    );
    if (tracking < 0) tracking = guessTrackingColumn(rows.slice(r + 1), row);
    if (tracking < 0) return null;
    return { headerIndex: r, name, phone, remark, tracking, status };
  }
  return null;
}

const squash = (s: string) => s.replace(/\s+/g, "").toLowerCase();
// Without "COD", which is also inside words like "barcode".
const TEMPLATE_HEADERS = FLASH_COLUMNS.filter((h) => h !== "COD").map(squash);

// No tracking header: take the right-most column that is NOT one of the
// template's own columns (A–AB) and whose filled cells mostly look like
// tracking numbers ("ช่องท้าย"). Our own "WB-…" references never count.
function guessTrackingColumn(body: string[][], header: string[]): number {
  const width = Math.max(header.length, ...body.map((r) => r.length));
  for (let c = width - 1; c >= 0; c--) {
    const head = squash(header[c] ?? "");
    if (head && TEMPLATE_HEADERS.some((h) => head.includes(h))) continue;
    const values = body.map((r) => String(r[c] ?? "").trim()).filter(Boolean);
    if (values.length === 0) continue;
    const ok = values.filter((v) => !/^WB-/i.test(v) && normalizeTracking(v) && /[A-Z]/i.test(v)).length;
    if (ok / values.length >= 0.8) return c;
  }
  return -1;
}

export function extractTrackingRows(rows: string[][]): { rows: TrackingRow[]; error: string | null } {
  const h = findHeader(rows);
  if (!h) return { rows: [], error: "ไม่พบหัวตาราง หรือไม่พบคอลัมน์เลขพัสดุในไฟล์" };
  const out: TrackingRow[] = [];
  for (let r = h.headerIndex + 1; r < rows.length; r++) {
    const row = rows[r].map((c) => String(c ?? "").trim());
    if (row[0]?.includes("Please do not adjust the headers")) continue; // Flash's instruction row
    const name = h.name >= 0 ? row[h.name] ?? "" : "";
    const rawTracking = row[h.tracking] ?? "";
    const remark = h.remark >= 0 ? row[h.remark] ?? "" : row.join(" ");
    if (!name && !rawTracking && !remark) continue; // empty template row
    out.push({
      line: r + 1,
      name,
      phone: h.phone >= 0 ? digits(row[h.phone] ?? "") : "",
      refPrefix: refPrefixFromText(remark) ?? refPrefixFromText(row.join(" ")),
      tracking: rawTracking ? normalizeTracking(rawTracking) : null,
      rawTracking,
      cancelled: h.status >= 0 && has(row[h.status] ?? "", "ยกเลิก", "cancel"),
    });
  }
  return { rows: out, error: null };
}

// ---------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------
export type Candidate = {
  id: string;
  recipient_name: string;
  phone: string;
  shipping_status: string | null;
  tracking_number: string | null;
  previous_tracking_numbers?: string[] | null;
};

export type MatchStatus =
  | "ready" // will attach the tracking number
  | "same" // order already has this number
  | "conflict" // order already has another number / already shipped
  | "not_found" // no order matches
  | "ambiguous" // more than one order matches
  | "invalid_tracking" // empty or malformed number
  | "cancelled" // cancelled in Flash
  | "old_number" // this order's earlier parcel (returned, or address changed)
  | "duplicate"; // same number or same order twice in the file

export type MatchResult = {
  line: number;
  name: string;
  tracking: string | null;
  rawTracking: string;
  status: MatchStatus;
  orderId: string | null;
  matchedBy: "ref" | "name_phone" | null;
};

export function matchTrackingRows(rows: TrackingRow[], candidates: Candidate[]): MatchResult[] {
  const seenTracking = new Map<string, number>();
  const seenOrder = new Map<string, number>();
  return rows.map((row) => {
    const base = { line: row.line, name: row.name, tracking: row.tracking, rawTracking: row.rawTracking };
    if (row.cancelled) return { ...base, status: "cancelled", orderId: null, matchedBy: null };
    if (!row.tracking) return { ...base, status: "invalid_tracking", orderId: null, matchedBy: null };

    let found: Candidate[] = [];
    let matchedBy: MatchResult["matchedBy"] = null;
    if (row.refPrefix) {
      found = candidates.filter((c) => c.id.replace(/-/g, "").toLowerCase().startsWith(row.refPrefix!));
      matchedBy = "ref";
    }
    // Only for rows without our reference: a reference we don't know must not
    // land on another order by the same person.
    if (!row.refPrefix && row.name && row.phone) {
      found = candidates.filter((c) => digits(c.phone) === row.phone && normName(c.recipient_name) === normName(row.name));
      matchedBy = "name_phone";
    }
    if (found.length === 0) return { ...base, status: "not_found", orderId: null, matchedBy: null };
    if (found.length > 1) return { ...base, status: "ambiguous", orderId: null, matchedBy };

    const order = found[0];
    if (order.previous_tracking_numbers?.includes(row.tracking)) {
      return { ...base, status: "old_number", orderId: order.id, matchedBy };
    }
    if (seenTracking.has(row.tracking) || seenOrder.has(order.id)) {
      return { ...base, status: "duplicate", orderId: order.id, matchedBy };
    }
    seenTracking.set(row.tracking, row.line);
    seenOrder.set(order.id, row.line);

    if (order.tracking_number === row.tracking) return { ...base, status: "same", orderId: order.id, matchedBy };
    if (order.tracking_number || !["pending", "packing"].includes(order.shipping_status ?? "")) {
      return { ...base, status: "conflict", orderId: order.id, matchedBy };
    }
    return { ...base, status: "ready", orderId: order.id, matchedBy };
  });
}

export const MATCH_STATUS_LABEL: Record<MatchStatus, string> = {
  ready: "พร้อมบันทึก",
  same: "มีเลขนี้อยู่แล้ว",
  conflict: "ออเดอร์มีเลขอื่นแล้ว / ส่งไปแล้ว",
  not_found: "ไม่พบออเดอร์",
  ambiguous: "พบหลายออเดอร์ ตรวจเอง",
  invalid_tracking: "เลขพัสดุว่างหรือผิดรูปแบบ",
  cancelled: "ยกเลิกใน Flash แล้ว",
  old_number: "เลขเก่าของออเดอร์นี้",
  duplicate: "ซ้ำในไฟล์",
};
