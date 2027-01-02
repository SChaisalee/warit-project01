// PUT /api/admin/shipping/[orderId]/address  { address }
// Corrects the delivery address of a paid book order that has not been
// handed to the carrier yet (รอจัดของ / จัดของ / ตีกลับ). If a tracking number
// was already issued for the old address it is archived and cleared — the
// parcel has to be re-created in Flash. Every edit goes to admin_audit_log
// with the fields that changed and their previous values. Admin only.
import { NextResponse } from "next/server";
import { requireAdmin, UUID_RE } from "@/lib/admin-route";
import { normalizeShipping, validateShipping, type ShippingAddress } from "@/lib/shipping";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

const EDITABLE = ["pending", "packing", "returned"];

export async function PUT(req: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin } = authed;
  const { orderId } = await params;
  if (!UUID_RE.test(orderId)) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  let body: { address?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const checked = validateShipping(body.address);
  if (!checked.ok) {
    return NextResponse.json(
      { error: "shipping_invalid", message: "กรุณากรอกที่อยู่ให้ครบและถูกต้อง", fields: checked.errors },
      { status: 400 }
    );
  }

  const { data: order, error } = await admin
    .from("orders")
    .select("id, status, shipping_address, shipping_status, tracking_number, previous_tracking_numbers")
    .eq("id", orderId)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });
  if (!order || order.status !== "paid" || !order.shipping_address) {
    return NextResponse.json({ error: "not_found", message: "ไม่พบคำสั่งซื้อหนังสือ" }, { status: 404 });
  }
  if (!EDITABLE.includes(order.shipping_status as string)) {
    return NextResponse.json(
      { error: "too_late", message: "แก้ที่อยู่ได้เฉพาะก่อนส่งพัสดุ (รอจัดของ / จัดของ / ตีกลับ)" },
      { status: 409 }
    );
  }

  const before = normalizeShipping(order.shipping_address as Partial<ShippingAddress>);
  const after = checked.value;
  const changed = (Object.keys(after) as (keyof ShippingAddress)[]).filter((k) => (before[k] ?? "") !== after[k]);
  if (changed.length === 0) return NextResponse.json({ ok: true, changed: [], trackingCleared: null });

  const oldTracking = order.tracking_number as string | null;
  const { error: upErr } = await admin
    .from("orders")
    .update({
      shipping_address: after,
      address_edited_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ...(oldTracking
        ? {
            tracking_number: null,
            tracking_updated_at: null,
            previous_tracking_numbers: [...((order.previous_tracking_numbers as string[]) ?? []), oldTracking],
          }
        : {}),
    })
    .eq("id", orderId)
    .in("shipping_status", EDITABLE);
  if (upErr) {
    console.error("[admin/shipping/address] update failed", upErr);
    return NextResponse.json({ error: "db_error", message: "บันทึกไม่สำเร็จ" }, { status: 500 });
  }

  await logAdminAction(admin, authed.user.id, {
    action: "shipping.address",
    targetType: "order",
    targetId: orderId,
    details: {
      fields: changed,
      before: Object.fromEntries(changed.map((k) => [k, before[k] ?? ""])),
      tracking_cleared: oldTracking,
    },
  });
  return NextResponse.json({ ok: true, changed, trackingCleared: oldTracking });
}
