import type { SupabaseClient } from "@supabase/supabase-js";

// "Sales open" switch for static-catalog courses (public.course_sales). While
// a course's row says is_open = false, its sales page shows `note` (e.g.
// "เปิดขาย 15 ม.ค. 2570") instead of the buy buttons, the cart won't check it
// out and /api/checkout refuses it. The admin flips it on /admin/courses/<id>.
// No row = open, so courses never put on this list behave as before.

export type SaleState = { isOpen: boolean; note: string };

export const OPEN: SaleState = { isOpen: true, note: "" };

// Shown when the admin closed sales without writing a note.
export const DEFAULT_CLOSED_NOTE = "ยังไม่เปิดขาย";

type Row = { course_id: number; is_open: boolean; closed_note: string | null };

function toState(row: Row): SaleState {
  return { isOpen: row.is_open, note: row.closed_note?.trim() || DEFAULT_CLOSED_NOTE };
}

// Sale state for each id (ids without a row are open). Works with any client:
// the table is readable by everyone.
export async function loadSaleStates(
  client: SupabaseClient,
  ids: number[]
): Promise<Map<number, SaleState>> {
  const out = new Map<number, SaleState>(ids.map((id) => [id, OPEN]));
  if (ids.length === 0) return out;
  const { data, error } = await client
    .from("course_sales")
    .select("course_id, is_open, closed_note")
    .in("course_id", ids);
  if (error) throw error;
  for (const row of (data ?? []) as Row[]) out.set(row.course_id, toState(row));
  return out;
}
