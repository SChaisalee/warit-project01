// Stripe webhook. Signature-verified with STRIPE_WEBHOOK_SECRET (required —
// fails closed), then the order is synced from the PaymentIntent fetched back
// from Stripe, so the event body itself is never trusted for amounts.
import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { adminClient } from "@/lib/auth-server";
import { stripe } from "@/lib/stripe-server";
import { syncStripeOrder } from "@/lib/stripe-sync";

export const runtime = "nodejs";

const HANDLED = new Set([
  "payment_intent.succeeded",
  "payment_intent.payment_failed",
  "payment_intent.canceled",
  "payment_intent.requires_action",
]);

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[stripe-webhook] STRIPE_WEBHOOK_SECRET not configured");
    return NextResponse.json({ error: "server_misconfigured" }, { status: 500 });
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "missing_signature" }, { status: 400 });

  // The signature covers the exact raw body, so read it as text.
  const payload = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(payload, signature, secret);
  } catch {
    return NextResponse.json({ error: "bad_signature" }, { status: 400 });
  }

  if (!HANDLED.has(event.type)) return NextResponse.json({ ignored: true });

  const pi = event.data.object as Stripe.PaymentIntent;
  const orderId = pi.metadata?.order_id;
  if (!orderId) return NextResponse.json({ ignored: true });

  const outcome = await syncStripeOrder(adminClient(), orderId);
  // 500 → Stripe retries; only for failures that a retry could fix.
  if (outcome === "error") return NextResponse.json({ error: "sync_failed" }, { status: 500 });
  return NextResponse.json({ ok: true, status: outcome });
}
