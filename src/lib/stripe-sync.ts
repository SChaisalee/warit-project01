// Brings one Stripe-paid order in line with its PaymentIntent. Used by the
// Stripe webhook and by the checkout page's status poll, so a missed webhook
// can't leave a paid student without their course. Stripe is the source of
// truth: we always re-fetch the PaymentIntent and check it belongs to this
// order and matches the amount before granting anything.
import type { SupabaseClient } from "@supabase/supabase-js";
import { stripe } from "@/lib/stripe-server";
import { fulfilPaidOrder } from "@/lib/fulfil-order";

export type SyncOutcome =
  | "paid"
  | "pending"
  | "expired"
  | "failed"
  | "not_stripe"
  | "not_found"
  | "mismatch"
  | "error";

type OrderRow = {
  id: string;
  user_id: string;
  status: string;
  total_amount: number;
  expires_at: string | null;
  payment_provider: string;
  stripe_payment_intent_id: string | null;
};

export async function syncStripeOrder(admin: SupabaseClient, orderId: string): Promise<SyncOutcome> {
  const { data, error } = await admin
    .from("orders")
    .select("id, user_id, status, total_amount, expires_at, payment_provider, stripe_payment_intent_id")
    .eq("id", orderId)
    .maybeSingle();
  if (error || !data) return "not_found";
  const order = data as OrderRow;
  if (order.payment_provider !== "stripe" || !order.stripe_payment_intent_id) return "not_stripe";
  if (order.status === "paid") return "paid";

  let pi;
  try {
    pi = await stripe().paymentIntents.retrieve(order.stripe_payment_intent_id);
  } catch (e) {
    console.error("[stripe-sync] retrieve failed", orderId, e);
    return "error";
  }

  // The PaymentIntent must be the one we made for this order, for this amount.
  if (pi.metadata?.order_id !== order.id) {
    console.error("[stripe-sync] order id mismatch", { orderId, pi: pi.id });
    return "mismatch";
  }
  if (pi.currency !== "thb" || pi.amount !== order.total_amount) {
    console.error("[stripe-sync] amount mismatch", { orderId, amount: pi.amount, currency: pi.currency });
    return "mismatch";
  }

  if (pi.status === "succeeded") {
    // Granted even if our QR window passed: the student did pay this amount.
    const result = await fulfilPaidOrder(admin, order, "stripe");
    return result.ok ? "paid" : "error";
  }

  if (pi.status === "canceled") {
    await markIfNotPaid(admin, order.id, "expired");
    return "expired";
  }

  // Our QR window is over and nothing was paid: cancel so the old QR can't be
  // paid later, then expire the order. If Stripe refuses because it just got
  // paid, the next sync picks up the success.
  const expired = order.expires_at && new Date(order.expires_at).getTime() < Date.now();
  if (expired && (pi.status === "requires_action" || pi.status === "requires_payment_method")) {
    try {
      await stripe().paymentIntents.cancel(pi.id);
      await markIfNotPaid(admin, order.id, "expired");
      return "expired";
    } catch (e) {
      console.warn("[stripe-sync] cancel failed (may have just been paid)", orderId, e);
      return "pending";
    }
  }

  // PromptPay attempt failed and Stripe wants a new payment method.
  if (pi.status === "requires_payment_method" && pi.last_payment_error) {
    await markIfNotPaid(admin, order.id, "failed");
    return "failed";
  }

  return "pending";
}

async function markIfNotPaid(admin: SupabaseClient, orderId: string, status: "expired" | "failed") {
  // Only a still-pending order changes: never downgrade a paid one (events can
  // arrive out of order), and keep "cancelled" when checkout replaced it.
  await admin.from("orders").update({ status }).eq("id", orderId).eq("status", "pending");
}
