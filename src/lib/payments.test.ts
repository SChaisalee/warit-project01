import { describe, expect, it } from "vitest";
import { isStripeQrUrl, parseProvider } from "./payments";

describe("parseProvider", () => {
  it("defaults to omise", () => {
    expect(parseProvider(undefined)).toBe("omise");
    expect(parseProvider("")).toBe("omise");
    expect(parseProvider("paypal")).toBe("omise");
  });
  it("accepts stripe in any case", () => {
    expect(parseProvider("stripe")).toBe("stripe");
    expect(parseProvider(" Stripe ")).toBe("stripe");
  });
});

describe("isStripeQrUrl", () => {
  it("accepts Stripe QR images", () => {
    expect(isStripeQrUrl("https://qr.stripe.com/test_abc.png")).toBe(true);
  });
  it("rejects anything else", () => {
    expect(isStripeQrUrl("http://qr.stripe.com/x.png")).toBe(false);
    expect(isStripeQrUrl("https://qr.stripe.com.evil.com/x.png")).toBe(false);
    expect(isStripeQrUrl("https://user:pw@qr.stripe.com/x.png")).toBe(false);
    expect(isStripeQrUrl("https://api.omise.co/charges/x")).toBe(false);
    expect(isStripeQrUrl(null)).toBe(false);
  });
});
