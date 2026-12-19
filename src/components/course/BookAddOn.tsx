"use client";
// Ordering a course's printed book later, for students who bought the course
// without it. Each student can get the book once: a paid book order for the
// course that wasn't cancelled hides the offer (the server checks this too).
// Shown on the course page (owner view) and in the course map bar.
import { useState } from "react";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BuyFlowDialog } from "@/components/course/BuyFlowDialog";
import type { CourseBook } from "@/lib/books";
import type { CartItem } from "@/lib/cart-store";
import type { Course } from "@/lib/data";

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

/**
 * Button + dialog: address, then the PromptPay QR for the book. `compact` is
 * the small pill for the course map bar (text hidden on phones).
 */
export function BookAddOnButton({
  item,
  book,
  userId,
  compact = false,
  className = "",
}: {
  item: CartItem;
  book: CourseBook;
  userId: string;
  compact?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const label = `สั่งหนังสือประกอบ ฿${book.price.toLocaleString()}`;
  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={label}
          title={label}
          className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-gold-100 px-2.5 text-xs font-semibold text-gold-900 transition-colors hover:bg-gold-200 ${className}`}
        >
          <BookOpen className="h-4 w-4" />
          <span className="hidden sm:inline">หนังสือ</span>
        </button>
      ) : (
        <Button
          type="button"
          variant="outline"
          onClick={() => setOpen(true)}
          className={`h-11 border-gold-300 bg-gold-50 text-gold-900 hover:bg-gold-100 ${className}`}
        >
          <BookOpen className="mr-1.5 h-4 w-4" />
          {label}
        </Button>
      )}
      <BuyFlowDialog open={open} onOpenChange={setOpen} item={item} book={book} userId={userId} bookOnly />
    </>
  );
}
