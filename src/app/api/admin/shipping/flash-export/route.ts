// GET /api/admin/shipping/flash-export?status=packing&ids=uuid,uuid
// Flash Express order workbook (.xlsx, Flash's own template filled in) for the
// selected orders, or every order in the given delivery status. Our order
// reference goes in as the customer order number so Flash's result file can be
// matched back. Orders with a value too long for Flash are named in the
// X-Flash-Check header. Written to admin_audit_log first. Admin only.
import { NextResponse } from "next/server";
import { requireAdmin, UUID_RE } from "@/lib/admin-route";
import { listShippingOrders, parseShippingFilter, type ShippingOrder } from "@/lib/admin-shipping";
import { buildFlashRows, type ParcelSpec } from "@/lib/flash";
import { writeFlashWorkbook } from "@/lib/xlsx-server";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

const BATCH = 500;
const MAX_ROWS = 5000;

export async function GET(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin } = authed;

  const params = new URL(req.url).searchParams;
  const filter = parseShippingFilter(params);
  const ids = (params.get("ids") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => UUID_RE.test(s))
    .slice(0, 1000);

  const orders: ShippingOrder[] = [];
  try {
    for (let offset = 0; offset < MAX_ROWS; offset += BATCH) {
      const page = await listShippingOrders(admin, filter, BATCH, offset, ids.length > 0 ? ids : undefined);
      orders.push(...page.rows);
      if (page.rows.length < BATCH) break;
    }
  } catch (e) {
    console.error("[admin/shipping/flash-export] list failed", e);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  if (orders.length === 0) {
    return NextResponse.json({ error: "empty", message: "ไม่มีคำสั่งซื้อให้ส่งออก" }, { status: 400 });
  }
  // Oldest first: the order they were paid in.
  orders.reverse();

  const courseIds = [...new Set(orders.flatMap((o) => o.order_items.filter((i) => i.book_qty > 0).map((i) => i.course_id)))];
  const { data: books } = await admin
    .from("course_books")
    .select("course_id, weight_kg, width_cm, length_cm, height_cm")
    .in("course_id", courseIds.length ? courseIds : [-1]);
  const parcels = new Map<number, ParcelSpec>(
    (books ?? []).map((b) => [
      b.course_id as number,
      {
        weight_kg: Number(b.weight_kg),
        width_cm: b.width_cm as number | null,
        length_cm: b.length_cm as number | null,
        height_cm: b.height_cm as number | null,
      },
    ])
  );

  const logged = await logAdminAction(admin, authed.user.id, {
    action: "export.flash",
    details: { rows: orders.length, selected: ids.length, status: filter.status },
  });
  if (!logged) return NextResponse.json({ error: "audit_failed" }, { status: 500 });

  const { rows, tooLong } = buildFlashRows(orders, parcels);
  const xlsx = await writeFlashWorkbook(rows);
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(new Uint8Array(xlsx), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="flash-orders-${date}.xlsx"`,
      "Cache-Control": "no-store",
      ...(tooLong.length > 0 && { "X-Flash-Check": tooLong.slice(0, 50).join(", ") }),
    },
  });
}
