// GET /api/admin/shipping?status=&from=YYYY-MM-DD&to=YYYY-MM-DD&page=&pageSize=
// Paid book orders awaiting/after delivery, newest first, with the address
// snapshot, book lines and recent status history. Admin only.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-route";
import { listShippingOrders, parseShippingFilter } from "@/lib/admin-shipping";
import { SHIPPING_STATUSES, type ShippingStatus } from "@/lib/shipping-status";

export const runtime = "nodejs";

const PAGE_SIZES = [10, 20, 50, 100];

export async function GET(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin } = authed;

  const params = new URL(req.url).searchParams;
  const filter = parseShippingFilter(params);
  const pageSize = PAGE_SIZES.includes(Number(params.get("pageSize"))) ? Number(params.get("pageSize")) : 20;
  const page = Math.max(1, Math.floor(Number(params.get("page")) || 1));

  try {
    const countFor = (status: ShippingStatus) =>
      admin
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("status", "paid")
        .not("shipping_address", "is", null)
        .eq("shipping_status", status)
        .then((r) => [status, r.count ?? 0] as const);
    const [{ rows, total }, countRows, packedWithTracking] = await Promise.all([
      listShippingOrders(admin, filter, pageSize, (page - 1) * pageSize),
      Promise.all(SHIPPING_STATUSES.map(countFor)),
      admin
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("status", "paid")
        .eq("shipping_status", "packing")
        .not("tracking_number", "is", null)
        .then((r) => r.count ?? 0),
    ]);
    const counts = Object.fromEntries(countRows);
    const ids = rows.map((r) => r.id);
    const history: Record<string, unknown[]> = {};
    if (ids.length > 0) {
      const { data } = await admin
        .from("shipping_status_history")
        .select("order_id, from_status, to_status, note, created_at")
        .in("order_id", ids)
        .order("created_at", { ascending: false });
      for (const h of data ?? []) (history[h.order_id as string] ??= []).push(h);
    }
    return NextResponse.json({
      rows: rows.map((r) => ({ ...r, history: history[r.id] ?? [] })),
      total,
      counts,
      packedWithTracking,
      page,
      pageSize,
    });
  } catch (e) {
    console.error("[admin/shipping] list failed", e);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}
