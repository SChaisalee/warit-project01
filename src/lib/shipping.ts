// Shipping address for book orders. Shared by the checkout form (client) and
// /api/checkout (server) so both enforce exactly the same rules; the server
// result is the one that counts.
//
// The form asks for first name and last name separately; recipient_name
// ("first last") is derived from them and is what receipts, admin pages, CSV
// and the Flash file use. Addresses saved before the split only have
// recipient_name — normalizeShipping() splits those for the form.

export type ShippingAddress = {
  first_name: string;
  last_name: string;
  recipient_name: string; // derived: `${first_name} ${last_name}`
  phone: string;
  address_line: string; // บ้านเลขที่ / อาคาร / หมู่บ้าน
  street: string; // ถนน / ซอย (optional)
  subdistrict: string; // แขวง / ตำบล
  district: string; // เขต / อำเภอ
  province: string;
  postal_code: string;
  note: string; // optional delivery note
};

export type ShippingField = keyof ShippingAddress;

export const EMPTY_SHIPPING: ShippingAddress = {
  first_name: "",
  last_name: "",
  recipient_name: "",
  phone: "",
  address_line: "",
  street: "",
  subdistrict: "",
  district: "",
  province: "",
  postal_code: "",
  note: "",
};

// Fields the person types (recipient_name is computed, never typed).
const INPUT_FIELDS: Exclude<ShippingField, "recipient_name">[] = [
  "first_name",
  "last_name",
  "phone",
  "address_line",
  "street",
  "subdistrict",
  "district",
  "province",
  "postal_code",
  "note",
];

// Flash Express drops anything longer when the order file is imported, so the
// form stops it here. `address` counts the parts joined by spaces, without the
// postal code.
export const CARRIER_LIMITS = { name: 50, address: 300, note: 80 };

export const MAX_LEN: Record<ShippingField, number> = {
  first_name: CARRIER_LIMITS.name,
  last_name: CARRIER_LIMITS.name,
  recipient_name: CARRIER_LIMITS.name,
  phone: 20,
  address_line: 200,
  street: 150,
  subdistrict: 100,
  district: 100,
  province: 100,
  postal_code: 5,
  note: CARRIER_LIMITS.note,
};

const OPTIONAL = new Set<ShippingField>(["street", "note"]);
// Flash looks these up by their Thai names ("Bangkok" is not recognised).
const THAI_ONLY: ShippingField[] = ["subdistrict", "district", "province"];

export const SHIPPING_LABELS: Record<ShippingField, string> = {
  first_name: "ชื่อผู้รับ",
  last_name: "นามสกุลผู้รับ",
  recipient_name: "ชื่อ-นามสกุลผู้รับ",
  phone: "เบอร์โทรศัพท์",
  address_line: "บ้านเลขที่ / อาคาร / หมู่บ้าน",
  street: "ถนน / ซอย",
  subdistrict: "แขวง / ตำบล",
  district: "เขต / อำเภอ",
  province: "จังหวัด",
  postal_code: "รหัสไปรษณีย์",
  note: "รายละเอียดเพิ่มเติมสำหรับการจัดส่ง",
};

// Fills first/last name from an older address that only has recipient_name
// (first word = first name, the rest = last name), and any missing keys.
export function normalizeShipping(input: Partial<ShippingAddress> | null | undefined): ShippingAddress {
  const a = { ...EMPTY_SHIPPING, ...(input ?? {}) };
  if (!a.first_name && !a.last_name && a.recipient_name) {
    const [first, ...rest] = a.recipient_name.trim().split(/\s+/);
    a.first_name = first ?? "";
    a.last_name = rest.join(" ");
  }
  return a;
}

export type ShippingValidation =
  | { ok: true; value: ShippingAddress }
  | { ok: false; errors: Partial<Record<ShippingField, string>> };

// Trims every field, strips separators from the phone number, and checks
// required fields, lengths (each field and the carrier's totals), Thai area
// names, a Thai phone number (0 + 8–9 digits) and a 5-digit postal code. Unknown keys in the input are dropped.
export function validateShipping(input: unknown): ShippingValidation {
  const raw = normalizeShipping(
    (input && typeof input === "object" ? input : {}) as Partial<ShippingAddress>
  ) as unknown as Record<string, unknown>;
  const value = { ...EMPTY_SHIPPING };
  const errors: Partial<Record<ShippingField, string>> = {};

  for (const field of INPUT_FIELDS) {
    const v = raw[field];
    const text = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
    value[field] = text;
    if (!text && !OPTIONAL.has(field)) {
      errors[field] = `กรุณากรอก${SHIPPING_LABELS[field]}`;
    } else if (text.length > MAX_LEN[field]) {
      errors[field] = `${SHIPPING_LABELS[field]}ยาวเกิน ${MAX_LEN[field]} ตัวอักษร`;
    }
  }
  value.recipient_name = [value.first_name, value.last_name].filter(Boolean).join(" ");
  if (value.recipient_name.length > CARRIER_LIMITS.name && !errors.first_name) {
    errors.last_name ??= `ชื่อและนามสกุลรวมกันต้องไม่เกิน ${CARRIER_LIMITS.name} ตัวอักษร`;
  }
  if (carrierAddress(value).length > CARRIER_LIMITS.address) {
    errors.address_line ??= `ที่อยู่ทุกช่องรวมกันต้องไม่เกิน ${CARRIER_LIMITS.address} ตัวอักษร`;
  }
  for (const field of THAI_ONLY) {
    if (value[field] && !/[ก-ฮ]/.test(value[field])) errors[field] ??= `กรุณากรอก${SHIPPING_LABELS[field]}เป็นภาษาไทย`;
  }

  value.phone = value.phone.replace(/[\s-]/g, "");
  if (value.phone && !errors.phone && !/^0\d{8,9}$/.test(value.phone)) {
    errors.phone = "เบอร์โทรศัพท์ต้องขึ้นต้นด้วย 0 และมี 9–10 หลัก";
  }
  if (value.postal_code && !errors.postal_code && !/^\d{5}$/.test(value.postal_code)) {
    errors.postal_code = "รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก";
  }

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, value };
}

// The address as the carrier wants it: detail, sub-district, district and
// province separated by spaces (the postal code has its own column).
export function carrierAddress(a: ShippingAddress): string {
  return [a.address_line, a.street, a.subdistrict, a.district, a.province]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(" ");
}

// One-line address for receipts, admin tables and CSV exports.
export function formatAddress(a: ShippingAddress): string {
  return [a.address_line, a.street, a.subdistrict, a.district, a.province, a.postal_code]
    .filter(Boolean)
    .join(" ");
}
