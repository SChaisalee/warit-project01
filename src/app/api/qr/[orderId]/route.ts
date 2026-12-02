// Proxies the PromptPay QR image (Omise or Stripe) so the browser shows it
// from our own origin; Omise's needs the secret key, Stripe's is a public URL.
import { NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth-server";
import { omiseSecretKey } from "@/lib/omise-server";
import { isOmiseApiUrl } from "@/lib/omise-url";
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

  if (order.payment_provider === "stripe") {
    if (!isStripeQrUrl(order.qr_image_url)) {
      console.error("[qr] refusing non-Stripe qr_image_url", orderId);
      return new NextResponse("bad_qr_url", { status: 502 });
    }
    const sres = await fetch(order.qr_image_url, { cache: "no-store" });
    if (!sres.ok) return new NextResponse("stripe_fetch_failed", { status: 502 });
    return new NextResponse(await sres.arrayBuffer(), {
      status: 200,
      headers: {
        "content-type": sres.headers.get("content-type") ?? "image/png",
        "cache-control": "private, max-age=300",
      },
    });
  }

  // The secret key goes ONLY to Omise's API host. qr_image_url lives in a row
  // the student could once edit, so never trust it as a destination.
  if (!isOmiseApiUrl(order.qr_image_url)) {
    console.error("[qr] refusing non-Omise qr_image_url", orderId);
    return new NextResponse("bad_qr_url", { status: 502 });
  }
  const res = await fetch(order.qr_image_url, {
    headers: {
      Authorization: `Basic ${Buffer.from(omiseSecretKey + ":").toString("base64")}`,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    return new NextResponse("omise_fetch_failed", { status: 502 });
  }

  const blob = await res.arrayBuffer();
  return new NextResponse(blob, {
    status: 200,
    headers: {
      "content-type": res.headers.get("content-type") ?? "image/png",
      "cache-control": "private, max-age=300",
    },
  });
}
