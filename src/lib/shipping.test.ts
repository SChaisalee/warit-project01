import { describe, expect, it } from "vitest";
import { formatAddress, normalizeShipping, validateShipping } from "./shipping";

const good = {
  first_name: "  สมชาย ",
  last_name: " ใจดี ",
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
    expect(r.value.first_name).toBe("สมชาย");
    expect(r.value.last_name).toBe("ใจดี");
    expect(r.value.recipient_name).toBe("สมชาย ใจดี");
    expect(r.value.phone).toBe("0812345678");
  });

  it("requires every mandatory field but not street or note", () => {
    const r = validateShipping({});
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.errors).sort()).toEqual(
      ["address_line", "district", "first_name", "last_name", "phone", "postal_code", "province", "subdistrict"].sort()
    );
  });

  it("requires a last name", () => {
    const r = validateShipping({ ...good, last_name: " " });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.errors)).toEqual(["last_name"]);
  });

  it("never trusts a recipient_name sent alongside first/last name", () => {
    const r = validateShipping({ ...good, recipient_name: "คนอื่น" });
    expect(r.ok && r.value.recipient_name).toBe("สมชาย ใจดี");
  });

  it("accepts an address saved before the name split", () => {
    const { first_name: _f, last_name: _l, ...old } = good;
    void _f;
    void _l;
    const r = validateShipping({ ...old, recipient_name: "สมหญิง  รักเรียน ดีมาก" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect([r.value.first_name, r.value.last_name]).toEqual(["สมหญิง", "รักเรียน ดีมาก"]);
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

  it("keeps to what Flash accepts", () => {
    const errorsOf = (over: object) => {
      const r = validateShipping({ ...good, ...over });
      return r.ok ? {} : r.errors;
    };
    expect(Object.keys(errorsOf({ note: "ก".repeat(81) }))).toEqual(["note"]);
    expect(errorsOf({ note: "ก".repeat(80) })).toEqual({});
    expect(Object.keys(errorsOf({ first_name: "ก".repeat(25), last_name: "ข".repeat(25) }))).toEqual(["last_name"]);
    expect(errorsOf({ first_name: "ก".repeat(25), last_name: "ข".repeat(24) })).toEqual({});
    expect(Object.keys(errorsOf({ address_line: "ก".repeat(200), street: "ข".repeat(100) }))).toEqual(["address_line"]);
    expect(Object.keys(errorsOf({ province: "Bangkok", district: "Chatuchak" })).sort()).toEqual(["district", "province"]);
    expect(errorsOf({ address_line: "184/233 Forum Tower" })).toEqual({});
  });

  it("ignores non-string values", () => {
    const r = validateShipping({ ...good, province: { $gt: "" } });
    expect(r.ok).toBe(false);
  });
});

describe("normalizeShipping", () => {
  it("splits an old recipient_name and keeps explicit first/last names", () => {
    expect(normalizeShipping({ recipient_name: "คุณ ก ข" })).toMatchObject({ first_name: "คุณ", last_name: "ก ข" });
    expect(normalizeShipping({ recipient_name: "x y", first_name: "a", last_name: "b" })).toMatchObject({
      first_name: "a",
      last_name: "b",
    });
    expect(normalizeShipping(null).first_name).toBe("");
  });
});

describe("formatAddress", () => {
  it("joins the non-empty parts", () => {
    const r = validateShipping(good);
    if (!r.ok) throw new Error("expected valid");
    expect(formatAddress(r.value)).toBe("99/1 หมู่บ้านสุขใจ ลาดยาว จตุจักร กรุงเทพมหานคร 10900");
  });
});
