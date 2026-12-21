// Called by the checkout page while a Stripe order is pending, so the order
// flips to paid (or expired) even if a webhook is slow or missed. Only the
// order's owner can trigger it; Stripe is re-checked server-side.
import { NextResponse } from "next/server";
import { authenticateRequest, adminClient } from "@/lib/auth-server";
import { checkRateLimit } from "@/lib/rate-limit";
import { syncStripeOrder } from "@/lib/stripe-sync";

export const runtime = "nodejs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const authed = await authenticateRequest(req);
  if (!authed) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { orderId } = await params;
  if (!UUID_RE.test(orderId)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const limit = await checkRateLimit(`order-sync:${authed.user.id}`, 30, 60_000);
  if (!limit.ok) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  // RLS: the student can only see their own order.
  const { data: own } = await authed.supabase
    .from("orders")
    .select("id, status, payment_provider")
    .eq("id", orderId)
    .maybeSingle();
  if (!own) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (own.payment_provider !== "stripe" || own.status !== "pending") {
    return NextResponse.json({ status: own.status });
  }

  const outcome = await syncStripeOrder(adminClient(), orderId);
  return NextResponse.json({ status: outcome });
}
