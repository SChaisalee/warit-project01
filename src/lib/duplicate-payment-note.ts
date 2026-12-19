// Pure part of the duplicate-payment check (src/lib/duplicate-payment.ts),
// kept apart so it can be unit-tested without the email/DB imports.

export type PaidLine = {
  course_id: number;
  course_title: string;
  book_only: boolean;
  book_qty: number;
};

export type EarlierLine = {
  order_id: string;
  paid_at: string | null;
  shipping_status: string | null;
  course_id: number;
  book_only: boolean;
  book_qty: number;
};

/**
 * The note for an order whose lines repeat something already paid in
 * `earlier` (other paid orders of the same student), or null if nothing does.
 * A course line repeats an earlier course line; a book bought later repeats an
 * earlier book that wasn't cancelled. Names the first earlier order.
 */
export function duplicateNote(lines: PaidLine[], earlier: EarlierLine[]): string | null {
  const byTime = [...earlier].sort((a, b) => (a.paid_at ?? "").localeCompare(b.paid_at ?? ""));
  const parts: string[] = [];
  for (const line of lines) {
    const prev = byTime.find((e) =>
      e.course_id !== line.course_id
        ? false
        : line.book_only
          ? e.book_qty > 0 && e.shipping_status !== "cancelled"
          : !e.book_only
    );
    if (!prev) continue;
    parts.push(
      `${line.book_only ? "หนังสือ" : "คอร์ส"} ${line.course_title} (จ่ายแล้วในออเดอร์ #${prev.order_id.slice(0, 8)})`
    );
  }
  return parts.length ? `จ่ายซ้ำ: ${parts.join(", ")}`.slice(0, 500) : null;
}
