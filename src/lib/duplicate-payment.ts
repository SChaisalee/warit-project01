// Duplicate payments. Checkout cancels a student's older unpaid QR for the same
// course before making a new one, but a saved QR picture might still get paid.
// Right after an order is paid for the first time we check whether the student
// already paid for the same course (or book) in another order. If so the order
// gets a note (orders.duplicate_note, shown in admin orders) and the admins get
// an email. Nothing is refunded automatically: a PromptPay refund needs the
// student's bank account, and the admin picks which order to refund.
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendAdminAlertEmail } from "@/lib/email-server";
import { SITE_URL } from "@/lib/site";
import { duplicateNote, type EarlierLine, type PaidLine } from "@/lib/duplicate-payment-note";

type EarlierRow = {
  course_id: number;
  book_only: boolean;
  book_qty: number;
  order_id: string;
  orders:
    | { paid_at: string | null; shipping_status: string | null }
    | { paid_at: string | null; shipping_status: string | null }[];
};

/** Check a just-paid order; flag it and email the admins if it repeats a payment. Never throws. */
export async function flagDuplicatePayment(
  admin: SupabaseClient,
  order: { id: string; user_id: string; total_amount: number },
  tag = "payment"
): Promise<void> {
  try {
    const { data: lineRows, error: lineErr } = await admin
      .from("order_items")
      .select("course_id, course_title, book_only, book_qty")
      .eq("order_id", order.id);
    if (lineErr) throw lineErr;
    const lines = (lineRows ?? []) as PaidLine[];
    if (lines.length === 0) return;

    const { data: earlierRows, error: earlierErr } = await admin
      .from("order_items")
      .select("course_id, book_only, book_qty, order_id, orders!inner(user_id, status, paid_at, shipping_status)")
      .in("course_id", [...new Set(lines.map((l) => l.course_id))])
      .neq("order_id", order.id)
      .eq("orders.user_id", order.user_id)
      .eq("orders.status", "paid");
    if (earlierErr) throw earlierErr;
    const earlier: EarlierLine[] = ((earlierRows ?? []) as EarlierRow[]).map((r) => {
      const o = Array.isArray(r.orders) ? r.orders[0] : r.orders;
      return {
        order_id: r.order_id,
        paid_at: o?.paid_at ?? null,
        shipping_status: o?.shipping_status ?? null,
        course_id: r.course_id,
        book_only: r.book_only,
        book_qty: r.book_qty,
      };
    });

    const note = duplicateNote(lines, earlier);
    if (!note) return;

    const { error: updErr } = await admin.from("orders").update({ duplicate_note: note }).eq("id", order.id);
    if (updErr) console.error(`[${tag}] could not save duplicate note`, order.id, updErr);
    console.warn(`[${tag}] duplicate payment`, order.id);

    const [{ data: buyer }, { data: admins }] = await Promise.all([
      admin.from("profiles").select("full_name, email").eq("id", order.user_id).maybeSingle(),
      admin.from("profiles").select("email").eq("is_admin", true),
    ]);
    const to = ((admins ?? []) as { email: string | null }[]).map((a) => a.email).filter((e): e is string => !!e);
    await sendAdminAlertEmail({
      to,
      subject: `มีการจ่ายเงินซ้ำ ออเดอร์ #${order.id.slice(0, 8)} — Warit Biology`,
      lines: [
        `ผู้ซื้อ: ${buyer?.full_name || "-"} (${buyer?.email || "-"})`,
        `ออเดอร์: #${order.id.slice(0, 8)} ยอด ฿${(order.total_amount / 100).toLocaleString("th-TH")}`,
        note,
        "ระบบไม่ได้คืนเงินให้อัตโนมัติ ตรวจสอบแล้วคืนเงินออเดอร์ที่ซ้ำได้ที่ Stripe Dashboard → Payments",
      ],
      link: { href: `${SITE_URL}/admin/orders`, label: "เปิดหน้าคำสั่งซื้อ" },
    });
  } catch (e) {
    console.error(`[${tag}] duplicate payment check failed (non-fatal)`, order.id, e);
  }
}
