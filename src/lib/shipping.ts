// Shipping address for book orders. Shared by the checkout form (client) and
// /api/checkout (server) so both enforce exactly the same rules; the server
// result is the one that counts.

export type ShippingAddress = {
  recipient_name: string;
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

const MAX_LEN: Record<ShippingField, number> = {
  recipient_name: 100,
  phone: 20,
  address_line: 200,
  street: 150,
  subdistrict: 100,
  district: 100,
  province: 100,
  postal_code: 5,
  note: 300,
};

const OPTIONAL = new Set<ShippingField>(["street", "note"]);

export const SHIPPING_LABELS: Record<ShippingField, string> = {
  recipient_name: "ชื่อผู้รับ",
  phone: "เบอร์โทรศัพท์",
  address_line: "บ้านเลขที่ / อาคาร / หมู่บ้าน",
  street: "ถนน / ซอย",
  subdistrict: "แขวง / ตำบล",
  district: "เขต / อำเภอ",
  province: "จังหวัด",
  postal_code: "รหัสไปรษณีย์",
  note: "รายละเอียดเพิ่มเติมสำหรับการจัดส่ง",
};

export type ShippingValidation =
  | { ok: true; value: ShippingAddress }
  | { ok: false; errors: Partial<Record<ShippingField, string>> };

// Trims every field, strips separators from the phone number, and checks
// required fields, lengths, a Thai phone number (0 + 8–9 digits) and a
// 5-digit postal code. Unknown keys in the input are dropped.
export function validateShipping(input: unknown): ShippingValidation {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const value = { ...EMPTY_SHIPPING };
  const errors: Partial<Record<ShippingField, string>> = {};

  for (const field of Object.keys(EMPTY_SHIPPING) as ShippingField[]) {
    const v = raw[field];
    const text = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
    value[field] = text;
    if (!text && !OPTIONAL.has(field)) {
      errors[field] = `กรุณากรอก${SHIPPING_LABELS[field]}`;
    } else if (text.length > MAX_LEN[field]) {
      errors[field] = `${SHIPPING_LABELS[field]}ยาวเกิน ${MAX_LEN[field]} ตัวอักษร`;
    }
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

// One-line address for receipts, admin tables and CSV exports.
export function formatAddress(a: ShippingAddress): string {
  return [a.address_line, a.street, a.subdistrict, a.district, a.province, a.postal_code]
    .filter(Boolean)
    .join(" ");
}
