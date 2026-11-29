// GET /api/admin/overview — headline numbers for the admin home plus the most
// recent admin activity. Revenue counts PAID orders only. Admin only.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-route";
import { courses as staticCourses } from "@/lib/data";
import { isStaticCourseOnSale } from "@/lib/sale-policy";

export const runtime = "nodejs";

type OverviewRow = Record<string, number | string>;

export async function GET(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin } = authed;

  const [overview, audit] = await Promise.all([
    admin.rpc("admin_overview"),
    admin
      .from("admin_audit_log")
      .select("id, actor_id, action, target_type, target_id, details, created_at")
      .order("created_at", { ascending: false })
      .limit(15),
  ]);
  if (overview.error) {
    console.error("[admin/overview] failed", overview.error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }

  const row = ((overview.data ?? []) as OverviewRow[])[0] ?? {};
  const n = (k: string) => Number(row[k] ?? 0);

  const actorIds = [...new Set((audit.data ?? []).map((a) => a.actor_id).filter(Boolean))] as string[];
  const names = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data } = await admin.from("profiles").select("id, full_name").in("id", actorIds);
    for (const p of data ?? []) names.set(p.id as string, (p.full_name as string) || "ผู้ดูแลระบบ");
  }

  return NextResponse.json(
    {
      students: n("students_count"),
      coursesOnSale: staticCourses.filter((c) => isStaticCourseOnSale(c.id)).length + n("published_db_courses"),
      orders: {
        total: n("orders_total"),
        paid: n("orders_paid"),
        pending: n("orders_pending"),
        expired: n("orders_expired"),
        failed: n("orders_failed"),
      },
      revenuePaid: n("revenue_paid_satang") / 100,
      revenue30d: n("revenue_30d_satang") / 100,
      books: {
        paidOrders: n("book_orders_paid"),
        toShip: n("books_to_ship"),
        inTransit: n("books_in_transit"),
      },
      coinsOutstanding: n("coins_outstanding"),
      activity: (audit.data ?? []).map((a) => ({
        id: a.id,
        action: a.action,
        targetType: a.target_type,
        targetId: a.target_id,
        actor: a.actor_id ? names.get(a.actor_id as string) ?? "ผู้ดูแลระบบ" : "—",
        createdAt: a.created_at,
      })),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
