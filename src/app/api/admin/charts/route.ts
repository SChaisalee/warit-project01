// GET /api/admin/charts?range=7|30|90|all — paid revenue and new students per
// day (or per month for "all"), and purchases per course split by book vs
// course only. Same counting rules as /api/admin/overview. Admin only.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-route";

export const runtime = "nodejs";

const RANGES: Record<string, number | null> = { "7": 7, "30": 30, "90": 90, all: null };

type Raw = {
  unit: "day" | "month";
  series: { date: string; revenue: number; orders: number; students: number }[];
  courses: { courseId: number; title: string; withBook: number; courseOnly: number; bookLater: number; amount: number }[];
};

export async function GET(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;

  const key = new URL(req.url).searchParams.get("range") ?? "30";
  if (!(key in RANGES)) return NextResponse.json({ error: "bad_range" }, { status: 400 });

  const { data, error } = await authed.admin.rpc("admin_charts", { p_days: RANGES[key] });
  if (error || !data) {
    console.error("[admin/charts] failed", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  const raw = data as Raw;
  return NextResponse.json(
    {
      unit: raw.unit,
      // satang → baht
      series: raw.series.map((s) => ({ ...s, revenue: Number(s.revenue) / 100 })),
      courses: raw.courses.map((c) => ({ ...c, bookLater: c.bookLater ?? 0, amount: Number(c.amount) / 100 })),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
