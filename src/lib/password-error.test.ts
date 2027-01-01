import { describe, expect, it } from "vitest";
import { translatePasswordError } from "./password-error";

describe("translatePasswordError", () => {
  it.each([
    ["Password is known to be weak and easy to guess, please choose a different one.", "ไม่ปลอดภัยพอ"],
    ["Password should be at least 8 characters.", "ไม่ปลอดภัยพอ"],
    ["New password should be different from the old password.", "ไม่ซ้ำกับรหัสผ่านเดิม"],
    ["Auth session missing!", "ลิงก์หมดอายุ"],
    ["Request rate limit reached", "รอสักครู่"],
  ])("explains %s", (message, expected) => {
    expect(translatePasswordError(message)).toContain(expected);
  });

  it("never shows an unknown English message", () => {
    expect(translatePasswordError("Failed to fetch")).not.toMatch(/[a-z]/i);
  });
});
