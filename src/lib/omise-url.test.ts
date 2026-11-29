import { describe, expect, it } from "vitest";
import { isOmiseApiUrl } from "./omise-url";

describe("isOmiseApiUrl", () => {
  it("accepts Omise API download URLs", () => {
    expect(isOmiseApiUrl("https://api.omise.co/charges/chrg_x/documents/docu_y/downloads/z")).toBe(true);
  });

  it.each([
    "https://evil.example/steal",
    "http://api.omise.co/charges/x",
    "https://api.omise.co.evil.example/x",
    "https://evil.example@api.omise.co.attacker.io/x",
    "https://user:pw@api.omise.co/x",
    "https://api.omise.co:8443/x",
    "https://vault.omise.co/x",
    "javascript:alert(1)",
    "not a url",
    "",
  ])("rejects %s", (url) => {
    expect(isOmiseApiUrl(url)).toBe(false);
  });

  it("rejects non-strings", () => {
    expect(isOmiseApiUrl(null)).toBe(false);
    expect(isOmiseApiUrl(undefined)).toBe(false);
  });
});
