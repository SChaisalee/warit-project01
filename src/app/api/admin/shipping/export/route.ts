// GET /api/admin/shipping/export?status=&from=&to=&ids=uuid,uuid
// CSV of book orders for the courier (Excel-ready, UTF-8 BOM, formula-safe):
// every order matching the filter, or only the selected `ids`. One row per
// order. Admin only.
import { NextResponse } from "next/server";
import { csvResponse, requireAdmin, UUID_RE } from "@/lib/admin-route";
import {
  listShippingOrders,
  parseShippingFilter,
  SHIPPING_STATUS_LABEL,
  type ShippingOrder,
} from "@/lib/admin-shipping";
import { toCsv } from "@/lib/csv";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

const BATCH = 500;
const MAX_ROWS = 20_000;

export async function GET(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;

  const params = new URL(req.url).searchParams;
  const filter = parseShippingFilter(params);
  const ids = (params.get("ids") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => UUID_RE.test(s))
    .slice(0, 1000);

  const rows: ShippingOrder[] = [];
  try {
    for (let offset = 0; offset < MAX_ROWS; offset += BATCH) {
      const page = await listShippingOrders(authed.admin, filter, BATCH, offset, ids.length > 0 ? ids : undefined);
      rows.push(...page.rows);
      if (page.rows.length < BATCH) break;
    }
  } catch (e) {
    console.error("[admin/shipping/export] failed", e);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }

  const logged = await logAdminAction(authed.admin, authed.user.id, {
    action: "export.shipping",
    details: { rows: rows.length, selected: ids.length, filter },
  });
  if (!logged) return NextResponse.json({ error: "audit_failed" }, { status: 500 });

  const csv = toCsv(
    [
      "Order ID",
      "วันที่สั่งซื้อ",
      "ชื่อผู้รับ",
      "เบอร์โทรศัพท์",
      "ที่อยู่",
      "แขวง/ตำบล",
      "เขต/อำเภอ",
      "จังหวัด",
      "รหัสไปรษณีย์",
      "หมายเหตุการจัดส่ง",
      "ชื่อคอร์ส",
      "รายการหนังสือ",
      "จำนวนหนังสือ",
      "ยอดเงิน (บาท)",
      "สถานะการจัดส่ง",
    ],
    rows.map((o) => {
      const a = o.shipping_address;
      const books = o.order_items.filter((i) => i.book_qty > 0);
      return [
        o.id,
        new Date(o.created_at).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" }),
        a.recipient_name,
        a.phone,
        [a.address_line, a.street].filter(Boolean).join(" "),
        a.subdistrict,
        a.district,
        a.province,
        a.postal_code,
        a.note,
        o.order_items.map((i) => i.course_title).join(" | "),
        books.map((b) => (b.book_qty > 1 ? `${b.book_title} × ${b.book_qty}` : b.book_title)).join(" | "),
        books.reduce((s, b) => s + b.book_qty, 0),
        o.total_amount / 100,
        o.shipping_status ? SHIPPING_STATUS_LABEL[o.shipping_status] : "",
      ];
    })
  );
  return csvResponse("shipping-orders", csv);
}
