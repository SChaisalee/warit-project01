// Which payment provider new orders use. Set PAYMENT_PROVIDER=stripe on the
// server to switch; anything else (or unset) keeps Omise. Orders already
// created keep the provider they were made with (orders.payment_provider).
export type PaymentProvider = "omise" | "stripe";

export function parseProvider(value: string | undefined | null): PaymentProvider {
  return value?.trim().toLowerCase() === "stripe" ? "stripe" : "omise";
}

export function activePaymentProvider(): PaymentProvider {
  return parseProvider(process.env.PAYMENT_PROVIDER);
}

// How long a Stripe PromptPay QR is offered before the order expires. Stripe
// doesn't document a lifetime for its PromptPay QR, so we set our own window
// and cancel the PaymentIntent once it passes.
export const STRIPE_QR_LIFETIME_MS = 30 * 60_000;

// Stripe-hosted PromptPay QR images only ever come from this host. The URL is
// read back from the database, so check it before fetching it server-side.
export function isStripeQrUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const u = new URL(value);
    return (
      u.protocol === "https:" &&
      u.hostname === "qr.stripe.com" &&
      !u.username &&
      !u.password &&
      (u.port === "" || u.port === "443")
    );
  } catch {
    return false;
  }
}
