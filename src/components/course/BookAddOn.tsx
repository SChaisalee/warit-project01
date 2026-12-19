"use client";
// Ordering a course's printed book later, for students who bought the course
// without it. Each student can get the book once: a paid book order for the
// course that wasn't cancelled hides the offer (the server checks this too).
// Shown on the course page (owner view) and on each คอร์สของฉัน card.
import { useState } from "react";
import { BookOpen, CheckCircle2 } from "lucide-react";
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
 * Button + dialog: address, then the PromptPay QR for the book. `chip` is the
 * small gold pill on a คอร์สของฉัน card.
 */
export function BookAddOnButton({
  item,
  book,
  userId,
  chip = false,
  className = "",
}: {
  item: CartItem;
  book: CourseBook;
  userId: string;
  chip?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const label = `สั่งหนังสือประกอบ ฿${book.price.toLocaleString()}`;
  return (
    <>
      {chip ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={label}
          title={label}
          className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-gold-300 bg-gold-100 px-2.5 text-xs font-semibold text-gold-900 transition-colors hover:bg-gold-200 ${className}`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          สั่งหนังสือ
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

/** Green pill for a course whose book the student already has; opens หนังสือของฉัน. */
export function HasBookChip({ onClick, className = "" }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="ดูสถานะการจัดส่งที่ หนังสือของฉัน"
      className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 ${className}`}
    >
      <CheckCircle2 className="h-3.5 w-3.5" />
      มีหนังสือแล้ว
    </button>
  );
}
