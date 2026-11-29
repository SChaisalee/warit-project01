// GET /api/admin/orders?search=&filter=&from=&to=&page=&pageSize=
// One page of orders with buyer, items and payment/shipping state. Search
// matches order ID, buyer name or email. Admin only.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-route";
import { listOrders, parseOrderQuery } from "@/lib/admin-orders";

export const runtime = "nodejs";

const PAGE_SIZES = [10, 20, 50];

export async function GET(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;

  const params = new URL(req.url).searchParams;
  const q = parseOrderQuery(params);
  const pageSize = PAGE_SIZES.includes(Number(params.get("pageSize"))) ? Number(params.get("pageSize")) : 20;
  const page = Math.max(1, Math.floor(Number(params.get("page")) || 1));

  try {
    const { rows, total } = await listOrders(authed.admin, q, pageSize, (page - 1) * pageSize);
    return NextResponse.json({ rows, total, page, pageSize });
  } catch (e) {
    console.error("[admin/orders] list failed", e);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}
