// Server-side query for the admin shipping queue: PAID orders that include a
// book (and therefore an address snapshot), filterable by delivery status and
// order date (Bangkok days), paged in the database.
import type { SupabaseClient } from "@supabase/supabase-js";
import { bangkokDayStart } from "./admin-route";
import type { ShippingAddress } from "./shipping";
import { SHIPPING_STATUSES, type ShippingStatus } from "./shipping-status";

export { SHIPPING_STATUSES, SHIPPING_STATUS_LABEL, type ShippingStatus } from "./shipping-status";

export type ShippingOrder = {
  id: string;
  user_id: string;
  created_at: string;
  paid_at: string | null;
  total_amount: number; // satang
  shipping_address: ShippingAddress;
  shipping_status: ShippingStatus | null;
  shipping_updated_at: string | null;
  tracking_number: string | null;
  shipping_carrier: string | null;
  previous_tracking_numbers: string[];
  delivery_photo_path: string | null;
  delivery_confirmed_at: string | null;
  address_edited_at: string | null;
  order_items: {
    course_id: number;
    course_title: string;
    price: number;
    book_title: string | null;
    book_price: number;
    book_qty: number;
  }[];
  customer: { full_name: string | null; email: string | null } | null;
};

export type ShippingFilter = {
  status: ShippingStatus | null;
  from: string | null; // ISO
  to: string | null; // ISO
};

export function parseShippingFilter(params: URLSearchParams): ShippingFilter {
  const s = params.get("status");
  return {
    status: (SHIPPING_STATUSES as readonly string[]).includes(s ?? "") ? (s as ShippingStatus) : null,
    from: bangkokDayStart(params.get("from")),
    to: bangkokDayStart(params.get("to"), true),
  };
}

export async function listShippingOrders(
  admin: SupabaseClient,
  f: ShippingFilter,
  limit: number,
  offset: number,
  onlyIds?: string[]
): Promise<{ rows: ShippingOrder[]; total: number }> {
  let q = admin
    .from("orders")
    .select(
      "id, user_id, created_at, paid_at, total_amount, shipping_address, shipping_status, shipping_updated_at, tracking_number, shipping_carrier, previous_tracking_numbers, delivery_photo_path, delivery_confirmed_at, address_edited_at, order_items(course_id, course_title, price, book_title, book_price, book_qty)",
      { count: "exact" }
    )
    .eq("status", "paid")
    .not("shipping_address", "is", null)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (f.status) q = q.eq("shipping_status", f.status);
  if (f.from) q = q.gte("created_at", f.from);
  if (f.to) q = q.lte("created_at", f.to);
  if (onlyIds && onlyIds.length > 0) q = q.in("id", onlyIds);

  const { data, error, count } = await q;
  if (error) throw error;
  const orders = (data ?? []) as Omit<ShippingOrder, "customer">[];

  // orders.user_id points at auth.users, so profiles are fetched separately.
  const userIds = [...new Set(orders.map((o) => o.user_id))];
  const customers = new Map<string, { full_name: string | null; email: string | null }>();
  if (userIds.length > 0) {
    const { data: profiles } = await admin.from("profiles").select("id, full_name, email").in("id", userIds);
    for (const p of profiles ?? []) customers.set(p.id as string, { full_name: p.full_name, email: p.email });
  }
  return {
    rows: orders.map((o) => ({ ...o, customer: customers.get(o.user_id) ?? null })),
    total: count ?? 0,
  };
}
