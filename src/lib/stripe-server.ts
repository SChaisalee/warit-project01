// Server-only Stripe client. Do NOT import from client components.
// Created on first use so a missing key only breaks Stripe paths, not every
// route that happens to import this module.
import Stripe from "stripe";

let client: Stripe | null = null;

export function stripe(): Stripe {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Missing STRIPE_SECRET_KEY");
  client = new Stripe(key, { maxNetworkRetries: 2, appInfo: { name: "Warit Biology" } });
  return client;
}
