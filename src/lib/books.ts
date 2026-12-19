// Course books: an optional printed book sold alongside a course.
// Rows live in public.course_books (admin-managed). Only books with
// is_available = true are readable by the public; prices are in baht and
// already include delivery.

export type CourseBook = {
  course_id: number;
  title: string;
  description: string;
  cover_url: string | null;
  price: number; // baht, shipping included
  is_available: boolean;
};

export const BOOK_COLUMNS = "course_id, title, description, cover_url, price, is_available";

// Admin-only: parcel weight/size used for the carrier (Flash) upload file.
export type AdminCourseBook = CourseBook & {
  weight_kg: number;
  width_cm: number | null;
  length_cm: number | null;
  height_cm: number | null;
};
export const ADMIN_BOOK_COLUMNS = `${BOOK_COLUMNS}, weight_kg, width_cm, length_cm, height_cm`;

// One order line as priced by the server: the course plus, when chosen, one
// copy of its book. Amounts are in baht; the order total and Stripe PaymentIntent are
// derived from these and never from anything the browser sent.
export type PricedLine = {
  courseId: number;
  courseTitle: string;
  coursePrice: number;
  book: { title: string; price: number; qty: number } | null;
  // The student already owns the course and is buying only its book later:
  // coursePrice is 0 and book is always set.
  bookOnly?: boolean;
};

export function lineTotal(line: PricedLine): number {
  return line.coursePrice + (line.book ? line.book.price * line.book.qty : 0);
}

export function orderTotal(lines: PricedLine[]): number {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}

// Combines server-verified course prices with the student's book choices.
// Returns the course id whose book was asked for but isn't on sale, so the
// caller can refuse the order instead of silently dropping the book.
export function buildLines(
  courses: { id: number; title: string; price: number }[],
  withBook: Set<number>,
  books: Map<number, CourseBook>
): { ok: true; lines: PricedLine[] } | { ok: false; unavailableBookFor: number } {
  const lines: PricedLine[] = [];
  for (const c of courses) {
    let book: PricedLine["book"] = null;
    if (withBook.has(c.id)) {
      const b = books.get(c.id);
      if (!b || !b.is_available) return { ok: false, unavailableBookFor: c.id };
      book = { title: b.title, price: b.price, qty: 1 };
    }
    lines.push({ courseId: c.id, courseTitle: c.title, coursePrice: c.price, book });
  }
  return { ok: true, lines };
}
