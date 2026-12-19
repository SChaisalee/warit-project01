// GET /api/admin/orders/export?search=&filter=&from=&to=&ids=uuid,uuid
// Sales/orders CSV (Excel-ready, UTF-8 BOM, formula-safe) for the current
// filter, or only the selected `ids`. No delivery addresses here — those are
// in the shipping export. Every export is written to admin_audit_log first.
// Admin only.
import { NextResponse } from "next/server";
import { csvResponse, requireAdmin, UUID_RE } from "@/lib/admin-route";
import { listOrders, parseOrderQuery, type AdminOrderRow } from "@/lib/admin-orders";
import { ORDER_STATUS_LABEL } from "@/lib/order-status";
import { SHIPPING_STATUS_LABEL, type ShippingStatus } from "@/lib/shipping-status";
import { toCsv } from "@/lib/csv";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

const BATCH = 500;
const MAX_ROWS = 20_000;

const thai = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" }) : "";

export async function GET(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;

  const params = new URL(req.url).searchParams;
  const q = parseOrderQuery(params);
  const ids = new Set(
    (params.get("ids") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => UUID_RE.test(s))
      .slice(0, 1000)
  );

  const rows: AdminOrderRow[] = [];
  try {
    for (let offset = 0; offset < MAX_ROWS; offset += BATCH) {
      const page = await listOrders(authed.admin, q, BATCH, offset);
      rows.push(...(ids.size > 0 ? page.rows.filter((r) => ids.has(r.order_id)) : page.rows));
      if (page.rows.length < BATCH) break;
    }
  } catch (e) {
    console.error("[admin/orders/export] failed", e);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }

  const logged = await logAdminAction(authed.admin, authed.user.id, {
    action: "export.orders",
    details: { rows: rows.length, selected: ids.size, filter: q.filter, search: q.search || null, from: q.from, to: q.to },
  });
  if (!logged) return NextResponse.json({ error: "audit_failed" }, { status: 500 });

  const csv = toCsv(
    [
      "Order ID",
      "วันที่สั่งซื้อ",
      "วันที่ชำระ",
      "สถานะการชำระ",
      "ชื่อผู้ซื้อ",
      "อีเมล",
      "รายการคอร์ส",
      "จำนวนคอร์ส",
      "จำนวนหนังสือ",
      "ยอดเงิน (บาท)",
      "ยอดที่ชำระแล้ว (บาท)",
      "สถานะการจัดส่ง",
      "จ่ายซ้ำ",
    ],
    rows.map((r) => [
      r.order_id,
      thai(r.created_at),
      thai(r.paid_at),
      ORDER_STATUS_LABEL[r.display_status] ?? r.display_status,
      r.full_name ?? "",
      r.email ?? "",
      r.course_titles ?? "",
      r.item_count,
      r.book_qty,
      r.total_amount / 100,
      r.status === "paid" ? r.total_amount / 100 : 0,
      r.shipping_status ? SHIPPING_STATUS_LABEL[r.shipping_status as ShippingStatus] ?? r.shipping_status : "",
      r.duplicate_note ?? "",
    ])
  );
  return csvResponse("orders", csv);
}
