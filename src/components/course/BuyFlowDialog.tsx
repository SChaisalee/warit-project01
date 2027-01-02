"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { AlertCircle, ArrowLeft, Loader2, MapPin, QrCode, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BookOption } from "@/components/course/BookOption";
import { ShippingForm } from "@/components/checkout/ShippingForm";
import { RefundNote } from "@/components/checkout/RefundNote";
import { isPreorder } from "@/lib/preorder";
import { supabase } from "@/lib/supabase";
import type { CartItem } from "@/lib/cart-store";
import type { CourseBook } from "@/lib/books";
import {
  EMPTY_SHIPPING,
  normalizeShipping,
  validateShipping,
  type ShippingAddress,
  type ShippingField,
} from "@/lib/shipping";

type Step = "book" | "address";

// The purchase steps after "ซื้อคอร์สนี้" for a course that has a printed
// book: 1) take the book or not, 2) (only with the book) the delivery
// address, then the PromptPay QR. The server re-prices everything and
// re-validates the address; nothing here is trusted.
// bookOnly: the student already owns the course and is ordering just its book,
// so the dialog is the address step alone and the total is the book price.
export function BuyFlowDialog({
  open,
  onOpenChange,
  item,
  book,
  userId,
  bookOnly = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: CartItem;
  book: CourseBook;
  userId: string;
  bookOnly?: boolean;
}) {
  const router = useRouter();
  const firstStep: Step = bookOnly ? "address" : "book";
  const [step, setStep] = useState<Step>(firstStep);
  const [withBook, setWithBook] = useState(bookOnly);
  const [shipping, setShipping] = useState<ShippingAddress>(EMPTY_SHIPPING);
  const [errors, setErrors] = useState<Partial<Record<ShippingField, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prefilled = useRef(false);

  const total = bookOnly ? book.price : item.price + (withBook ? book.price : 0);

  // Closing resets to the book question, so the next open starts at step 1.
  const handleOpenChange = (next: boolean) => {
    if (submitting) return;
    if (!next) {
      setStep(firstStep);
      setError(null);
      setErrors({});
    }
    onOpenChange(next);
  };

  // Pre-fill the address the student used last time (their own row only, RLS).
  useEffect(() => {
    if (!open || prefilled.current) return;
    prefilled.current = true;
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("user_shipping_addresses")
        .select("address")
        .eq("user_id", userId)
        .maybeSingle();
      if (!active || !data?.address) return;
      setShipping((cur) =>
        Object.values(cur).some(Boolean) ? cur : normalizeShipping(data.address as Partial<ShippingAddress>)
      );
    })();
    return () => {
      active = false;
    };
  }, [open, userId]);

  const pay = async () => {
    setError(null);
    let shippingPayload: ShippingAddress | undefined;
    if (withBook) {
      const checked = validateShipping(shipping);
      if (!checked.ok) {
        setErrors(checked.errors);
        setStep("address");
        setError("กรุณากรอกที่อยู่จัดส่งให้ครบและถูกต้อง");
        return;
      }
      setErrors({});
      shippingPayload = checked.value;
    }

    setSubmitting(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.push(`/login?next=/courses/${item.id}`);
        return;
      }
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({
          items: [bookOnly ? { id: item.id, withBook: true, bookOnly: true } : { id: item.id, withBook }],
          shipping: shippingPayload,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.orderId) {
        if (data.error === "shipping_invalid" && data.fields) {
          setErrors(data.fields);
          setStep("address");
        }
        setError(data.message || "สร้างคำสั่งซื้อไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        setSubmitting(false);
        return;
      }
      router.push(`/checkout/${data.orderId}`);
    } catch {
      setError("เชื่อมต่อระบบชำระเงินไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
      setSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-3xl bg-white shadow-2xl outline-none transition-transform data-[ending-style]:translate-y-8 data-[starting-style]:translate-y-8 sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-[min(36rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:data-[ending-style]:translate-y-[-46%] sm:data-[starting-style]:translate-y-[-46%]">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 pb-4 pt-5 sm:px-6">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-brand-700">
                {bookOnly ? "สั่งซื้อหนังสือ" : <>ขั้นตอน {step === "book" ? 1 : 2} จาก {withBook ? 2 : 1}</>}
              </p>
              <Dialog.Title className="mt-0.5 text-lg font-bold text-slate-900">
                {step === "book" ? "รับหนังสือประกอบการเรียนด้วยไหม?" : "ที่อยู่จัดส่งหนังสือ"}
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-sm text-slate-600">
                {step === "book"
                  ? item.title
                  : bookOnly
                    ? `${book.title} · สำหรับคอร์ส ${item.title}`
                    : "เราจะส่งหนังสือไปที่อยู่นี้หลังชำระเงินสำเร็จ"}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="ปิด"
              disabled={submitting}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40"
            >
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
            {step === "book" ? (
              <BookOption book={book} withBook={withBook} onChange={setWithBook} name={`buy-book-${item.id}`} disabled={submitting} />
            ) : (
              <ShippingForm value={shipping} onChange={setShipping} errors={errors} disabled={submitting} />
            )}

            <dl className="mt-5 space-y-1.5 rounded-xl bg-slate-50 px-4 py-3 text-sm" aria-live="polite">
              {!bookOnly && (
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-600">คอร์สเรียน</dt>
                  <dd className="text-slate-900">฿{item.price.toLocaleString()}</dd>
                </div>
              )}
              {withBook && (
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-600">หนังสือ (รวมค่าจัดส่ง)</dt>
                  <dd className="text-slate-900">
                    {bookOnly ? "" : "+"}฿{book.price.toLocaleString()}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-3 border-t border-slate-200 pt-1.5">
                <dt className="font-semibold text-slate-900">ยอดชำระ</dt>
                <dd className="font-bold text-brand-700">฿{total.toLocaleString()}</dd>
              </div>
            </dl>

            <RefundNote withBook={withBook} bookOnly={bookOnly} preorder={isPreorder(item.id)} className="mt-3" />

            {error && (
              <div role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-sm text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex gap-2 border-t border-slate-100 px-5 py-4 sm:px-6">
            {step === "address" && !bookOnly && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setError(null);
                  setStep("book");
                }}
                disabled={submitting}
                className="h-12 border-slate-200 px-4 text-slate-700"
              >
                <ArrowLeft className="mr-1 h-4 w-4" />
                ย้อนกลับ
              </Button>
            )}
            {step === "book" && withBook ? (
              <Button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep("address");
                }}
                className="h-12 flex-1 bg-brand-700 text-base text-white hover:bg-brand-800"
              >
                <MapPin className="mr-1.5 h-4 w-4" />
                ถัดไป: กรอกที่อยู่จัดส่ง
              </Button>
            ) : (
              <Button
                type="button"
                onClick={pay}
                disabled={submitting}
                className="h-12 flex-1 bg-brand-700 text-base text-white hover:bg-brand-800 disabled:opacity-70"
              >
                {submitting ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    กำลังสร้าง QR...
                  </>
                ) : (
                  <>
                    <QrCode className="mr-1.5 h-4 w-4" />
                    ชำระเงิน ฿{total.toLocaleString()}
                  </>
                )}
              </Button>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
