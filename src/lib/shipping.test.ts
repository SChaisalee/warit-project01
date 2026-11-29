import { describe, expect, it } from "vitest";
import { formatAddress, validateShipping } from "./shipping";

const good = {
  recipient_name: "  สมชาย  ใจดี ",
  phone: "081-234-5678",
  address_line: "99/1 หมู่บ้านสุขใจ",
  street: "",
  subdistrict: "ลาดยาว",
  district: "จตุจักร",
  province: "กรุงเทพมหานคร",
  postal_code: "10900",
  note: "",
};

describe("validateShipping", () => {
  it("accepts a complete address and normalizes it", () => {
    const r = validateShipping(good);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.recipient_name).toBe("สมชาย ใจดี");
    expect(r.value.phone).toBe("0812345678");
  });

  it("requires every mandatory field but not street or note", () => {
    const r = validateShipping({});
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.errors).sort()).toEqual(
      ["address_line", "district", "phone", "postal_code", "province", "recipient_name", "subdistrict"].sort()
    );
  });

  it("rejects a malformed phone number and postal code", () => {
    const r = validateShipping({ ...good, phone: "12345", postal_code: "1090" });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.phone).toBeDefined();
    expect(r.errors.postal_code).toBeDefined();
  });

  it("rejects over-long fields and drops unknown keys", () => {
    const r = validateShipping({ ...good, note: "ก".repeat(301), is_admin: true });
    expect(r.ok).toBe(false);
    const ok = validateShipping({ ...good, is_admin: true });
    expect(ok.ok && "is_admin" in ok.value).toBe(false);
  });

  it("ignores non-string values", () => {
    const r = validateShipping({ ...good, province: { $gt: "" } });
    expect(r.ok).toBe(false);
  });
});

describe("formatAddress", () => {
  it("joins the non-empty parts", () => {
    const r = validateShipping(good);
    if (!r.ok) throw new Error("expected valid");
    expect(formatAddress(r.value)).toBe("99/1 หมู่บ้านสุขใจ ลาดยาว จตุจักร กรุงเทพมหานคร 10900");
  });
});
