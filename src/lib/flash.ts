// Flash Express bulk-order file (out) and tracking result file (in).
// Pure functions only — the xlsx reading/writing lives in the API routes —
// so the column mapping and the matching rules are unit-tested.
import type { ShippingAddress } from "./shipping";

// Column headers of Flash's "Bulk_Order_Template" (A–O), in order.
export const FLASH_HEADERS = [
  "ลำดับ (No.)",
  "ชื่อผู้รับ (Recipient Name)*",
  "เบอร์โทรศัพท์ผู้รับ (Phone)*",
  "ที่อยู่ผู้รับ (Address)*",
  "ตำบล/แขวง (Sub-district)*",
  "อำเภอ/เขต (District)*",
  "จังหวัด (Province)*",
  "รหัสไปรษณีย์ (Postal Code)*",
  "ประเภทพัสดุ (Parcel Category)",
  "น้ำหนัก (kg)*",
  "กว้าง (cm)",
  "ยาว (cm)",
  "สูง (cm)",
  "ยอดเก็บเงินปลายทาง COD (บาท)",
  "หมายเหตุ / เลขออเดอร์ร้าน (Remark / Order ID)",
] as const;

export const FLASH_COLUMN_WIDTHS = [8, 24, 18, 38, 20, 20, 20, 16, 20, 12, 10, 10, 10, 18, 34];

// One of the template's own drop-down values.
export const FLASH_PARCEL_CATEGORY = "อื่นๆ";

// Our order reference printed in the Remark column: "WB-" + the first 8 hex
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
  order_items: { course_id: number; book_qty: number }[];
};

export type ParcelSpec = { weight_kg: number; width_cm: number | null; length_cm: number | null; height_cm: number | null };

export type FlashCell = string | number;

export function buildFlashRows(orders: ExportOrder[], parcels: Map<number, ParcelSpec>): FlashCell[][] {
  return orders.map((o, i) => {
    const a = o.shipping_address;
    const books = o.order_items.filter((it) => it.book_qty > 0);
    const weight = books.reduce((s, b) => s + (parcels.get(b.course_id)?.weight_kg ?? 0.5) * b.book_qty, 0);
    // A size only makes sense for a single copy of a single book.
    const single = books.length === 1 && books[0].book_qty === 1 ? parcels.get(books[0].course_id) : undefined;
    const remark = [orderRef(o.id), a.note?.trim()].filter(Boolean).join(" | ");
    return [
      i + 1,
      a.recipient_name,
      digits(a.phone),
      [a.address_line, a.street].map((s) => s?.trim()).filter(Boolean).join(" "),
      a.subdistrict,
      a.district,
      a.province,
      a.postal_code,
      FLASH_PARCEL_CATEGORY,
      Math.round(Math.max(weight, 0.1) * 100) / 100,
      single?.width_cm ?? "",
      single?.length_cm ?? "",
      single?.height_cm ?? "",
      0,
      remark,
    ];
  });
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
} | null {
  for (let r = 0; r < Math.min(rows.length, 20); r++) {
    const row = rows[r].map((c) => String(c ?? ""));
    const name = row.findIndex((c) => has(c, "ชื่อผู้รับ", "recipient name", "receiver name", "ชื่อ"));
    if (name < 0) continue;
    const phone = row.findIndex((c) => has(c, "เบอร์", "phone", "โทร"));
    const remark = row.findIndex((c) => has(c, "หมายเหตุ", "remark", "order id", "เลขออเดอร์"));
    let tracking = row.findIndex((c) =>
      has(c, "tracking", "เลขพัสดุ", "เลขติดตาม", "pno", "waybill", "awb", "หมายเลขพัสดุ")
    );
    if (tracking < 0) tracking = guessTrackingColumn(rows.slice(r + 1), row);
    if (tracking < 0) return null;
    return { headerIndex: r, name, phone, remark, tracking };
  }
  return null;
}

const TEMPLATE_HEADERS = new Set(FLASH_HEADERS.map((h) => h.replace(/\s+/g, "").toLowerCase()));

// No tracking header: take the right-most column that is NOT one of the
// template's own columns (A–O) and whose filled cells mostly look like
// tracking numbers ("ช่องท้าย"). Our own "WB-…" references never count.
function guessTrackingColumn(body: string[][], header: string[]): number {
  const width = Math.max(header.length, ...body.map((r) => r.length));
  for (let c = width - 1; c >= 0; c--) {
    const head = (header[c] ?? "").replace(/\s+/g, "").toLowerCase();
    if (head && TEMPLATE_HEADERS.has(head)) continue;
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
};

export type MatchStatus =
  | "ready" // will attach the tracking number
  | "same" // order already has this number
  | "conflict" // order already has another number / already shipped
  | "not_found" // no order matches
  | "ambiguous" // more than one order matches
  | "invalid_tracking" // empty or malformed number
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
    if (!row.tracking) return { ...base, status: "invalid_tracking", orderId: null, matchedBy: null };

    let found: Candidate[] = [];
    let matchedBy: MatchResult["matchedBy"] = null;
    if (row.refPrefix) {
      found = candidates.filter((c) => c.id.replace(/-/g, "").toLowerCase().startsWith(row.refPrefix!));
      matchedBy = "ref";
    }
    if (found.length === 0 && row.name && row.phone) {
      found = candidates.filter((c) => digits(c.phone) === row.phone && normName(c.recipient_name) === normName(row.name));
      matchedBy = "name_phone";
    }
    if (found.length === 0) return { ...base, status: "not_found", orderId: null, matchedBy: null };
    if (found.length > 1) return { ...base, status: "ambiguous", orderId: null, matchedBy };

    const order = found[0];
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
  duplicate: "ซ้ำในไฟล์",
};
