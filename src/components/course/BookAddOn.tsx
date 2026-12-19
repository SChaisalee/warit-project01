"use client";
// Ordering a course's printed book later, for students who bought the course
// without it. Each student can get the book once: a paid book order for the
// course that wasn't cancelled hides the offer (the server checks this too).
import { useState } from "react";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BuyFlowDialog } from "@/components/course/BuyFlowDialog";
import { coversFor } from "@/components/course/BookOption";
import type { CourseBook } from "@/lib/books";
import type { CartItem } from "@/lib/cart-store";
import type { Course } from "@/lib/data";
import { useBooks } from "@/lib/use-books";

export function courseToCartItem(c: Course): CartItem {
  return {
    id: c.id,
    title: c.title,
    instructor: c.instructor.name,
    price: c.price,
    originalPrice: c.originalPrice,
    color: c.color,
    category: c.category,
  };
}

/** Outline button + dialog: address, then the PromptPay QR for the book. */
export function BookAddOnButton({
  item,
  book,
  userId,
  className = "",
}: {
  item: CartItem;
  book: CourseBook;
  userId: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        className={`h-11 border-gold-300 bg-gold-50 text-gold-900 hover:bg-gold-100 ${className}`}
      >
        <BookOpen className="mr-1.5 h-4 w-4" />
        สั่งหนังสือประกอบ ฿{book.price.toLocaleString()}
      </Button>
      <BuyFlowDialog open={open} onOpenChange={setOpen} item={item} book={book} userId={userId} bookOnly />
    </>
  );
}

/**
 * "คอร์สของฉัน": one row per owned course whose book is on sale and that the
 * student hasn't had yet. Renders nothing when there is none.
 */
export function BookAddOnOffers({
  courses,
  hadBook,
  userId,
}: {
  courses: Course[];
  hadBook: Set<number>;
  userId: string;
}) {
  const candidates = courses.filter((c) => !hadBook.has(c.id));
  const { books } = useBooks(candidates.map((c) => c.id));
  const offers = candidates.flatMap((c) => {
    const book = books.get(c.id);
    return book ? [{ course: c, book }] : [];
  });
  if (offers.length === 0) return null;

  return (
    <section
      aria-labelledby="book-offers-heading"
      className="mb-6 rounded-3xl border border-white/80 bg-white/90 p-5 shadow-sm backdrop-blur-md"
    >
      <h2 id="book-offers-heading" className="flex items-center gap-2 font-semibold text-slate-900">
        <BookOpen className="h-5 w-5 text-gold-800" />
        สั่งหนังสือประกอบการเรียนเพิ่มได้
      </h2>
      <p className="mt-0.5 text-sm text-slate-600">ซื้อคอร์สไปแล้วแต่อยากได้หนังสือด้วย สั่งแยกได้ ราคารวมค่าจัดส่งแล้ว</p>
      <ul className="mt-4 space-y-3">
        {offers.map(({ course, book }) => (
          <li
            key={course.id}
            className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white p-3 sm:flex-row sm:items-center"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {coversFor(book)[0] ? (
                // eslint-disable-next-line @next/next/no-img-element -- admin-uploaded cover or bundled set art
                <img src={coversFor(book)[0]} alt="" className="h-14 w-11 shrink-0 rounded-md object-cover shadow-sm" />
              ) : (
                <span className="flex h-14 w-11 shrink-0 items-center justify-center rounded-md bg-gold-100 text-gold-800">
                  <BookOpen className="h-5 w-5" />
                </span>
              )}
              <div className="min-w-0">
                <p className="font-medium text-slate-900 line-clamp-2">{book.title}</p>
                <p className="text-xs text-slate-500 line-clamp-1">สำหรับคอร์ส {course.title}</p>
              </div>
            </div>
            <BookAddOnButton item={courseToCartItem(course)} book={book} userId={userId} className="w-full sm:w-auto" />
          </li>
        ))}
      </ul>
    </section>
  );
}
