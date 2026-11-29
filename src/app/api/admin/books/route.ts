// GET /api/admin/books — every course that can carry a book (static courses
// on sale + admin-created courses), each with its book row if one exists
// (available or not). Admin only.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-route";
import { ADMIN_BOOK_COLUMNS, type AdminCourseBook } from "@/lib/books";
import { courses as staticCourses } from "@/lib/data";
import { isStaticCourseOnSale } from "@/lib/sale-policy";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const authed = await requireAdmin(req);
  if (authed instanceof NextResponse) return authed;
  const { admin } = authed;

  const [{ data: dbCourses, error: cErr }, { data: books, error: bErr }] = await Promise.all([
    admin.from("courses").select("id, title, price, is_published").order("id"),
    admin.from("course_books").select(ADMIN_BOOK_COLUMNS),
  ]);
  if (cErr || bErr) {
    console.error("[admin/books] list failed", cErr ?? bErr);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }

  const bookBy = new Map(((books ?? []) as AdminCourseBook[]).map((b) => [b.course_id, b]));
  const courses = [
    ...staticCourses
      .filter((c) => isStaticCourseOnSale(c.id))
      .map((c) => ({ id: c.id, title: c.title, price: c.price, on_sale: true })),
    ...(dbCourses ?? []).map((c) => ({
      id: c.id as number,
      title: c.title as string,
      price: c.price as number,
      on_sale: c.is_published as boolean,
    })),
  ].map((c) => ({ ...c, book: bookBy.get(c.id) ?? null }));

  return NextResponse.json({ courses });
}
