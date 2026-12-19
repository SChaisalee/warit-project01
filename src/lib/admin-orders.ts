// Server-side helpers for the admin order list and its CSV export. Search,
// filters and paging run in Postgres (admin_list_orders).
import type { SupabaseClient } from "@supabase/supabase-js";
import { bangkokDayStart } from "./admin-route";
import { ORDER_FILTERS, type OrderFilter } from "./order-status";

export type AdminOrderRow = {
  order_id: string;
  created_at: string;
  paid_at: string | null;
  status: string;
  display_status: string;
  total_amount: number;
  user_id: string;
  full_name: string | null;
  email: string | null;
  item_count: number;
  course_titles: string | null;
  book_qty: number;
  shipping_status: string | null;
  // Set when this order paid for something the student had already paid for
  // (src/lib/duplicate-payment.ts): the admin should refund one of them.
  duplicate_note: string | null;
};

export type OrderQuery = {
  search: string;
  filter: OrderFilter;
  from: string | null;
  to: string | null;
};

export function parseOrderQuery(params: URLSearchParams): OrderQuery {
  const f = params.get("filter") ?? "all";
  return {
    search: (params.get("search") ?? "").trim().slice(0, 100),
    filter: (ORDER_FILTERS as readonly string[]).includes(f) ? (f as OrderFilter) : "all",
    from: bangkokDayStart(params.get("from")),
    to: bangkokDayStart(params.get("to"), true),
  };
}

export async function listOrders(
  admin: SupabaseClient,
  q: OrderQuery,
  limit: number,
  offset: number
): Promise<{ rows: AdminOrderRow[]; total: number }> {
  const args = {
    p_search: q.search || null,
    p_filter: q.filter,
    p_from: q.from,
    p_to: q.to,
  };
  const { data, error } = await admin.rpc("admin_list_orders", { ...args, p_limit: limit, p_offset: offset });
  if (error) throw error;
  const raw = (data ?? []) as (AdminOrderRow & { total_count: number })[];
  let total = raw[0]?.total_count ?? 0;
  if (raw.length === 0 && offset > 0) {
    const { data: first } = await admin.rpc("admin_list_orders", { ...args, p_limit: 1, p_offset: 0 });
    total = ((first ?? []) as { total_count: number }[])[0]?.total_count ?? 0;
  }
  return {
    rows: raw.map((r) => ({
      order_id: r.order_id,
      created_at: r.created_at,
      paid_at: r.paid_at,
      status: r.status,
      display_status: r.display_status,
      total_amount: r.total_amount,
      user_id: r.user_id,
      full_name: r.full_name,
      email: r.email,
      item_count: Number(r.item_count),
      course_titles: r.course_titles,
      book_qty: Number(r.book_qty),
      shipping_status: r.shipping_status,
      duplicate_note: r.duplicate_note ?? null,
    })),
    total: Number(total),
  };
}
