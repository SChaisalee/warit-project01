// Proxies the Stripe PromptPay QR image so the browser shows it from our own
// origin (the page's CSP doesn't allow qr.stripe.com directly).
import { NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth-server";
import { isStripeQrUrl } from "@/lib/payments";

export const runtime = "nodejs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  req: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const authed = await authenticateRequest(req);
  if (!authed) {
    return new NextResponse("unauthorized", { status: 401 });
  }
  const { orderId } = await params;
  if (!UUID_RE.test(orderId)) return new NextResponse("not_found", { status: 404 });

  const { data: order, error } = await authed.supabase
    .from("orders")
    .select("qr_image_url, user_id, status, payment_provider")
    .eq("id", orderId)
    .single();

  if (error || !order) return new NextResponse("not_found", { status: 404 });
  if (!order.qr_image_url) {
    return new NextResponse("no_qr_yet", { status: 425 });
  }

  // Only Stripe orders have a QR we can still show (old Omise test orders are
  // closed). The URL is read back from the DB, so check its host first.
  if (order.payment_provider !== "stripe" || !isStripeQrUrl(order.qr_image_url)) {
    console.error("[qr] refusing qr_image_url", orderId);
    return new NextResponse("bad_qr_url", { status: 502 });
  }
  const res = await fetch(order.qr_image_url, { cache: "no-store" });
  if (!res.ok) return new NextResponse("stripe_fetch_failed", { status: 502 });
  return new NextResponse(await res.arrayBuffer(), {
    status: 200,
    headers: {
      "content-type": res.headers.get("content-type") ?? "image/png",
      "cache-control": "private, max-age=300",
    },
  });
}
