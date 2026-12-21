"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useHydrated } from "@/lib/use-hydrated";
import {
  ShoppingCart,
  Check,
  Lock,
  Play,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Ban,
  BookOpen,
  CalendarClock,
} from "lucide-react";
import { isPreorder, PREORDER_TEXT } from "@/lib/preorder";
import { Button } from "@/components/ui/button";
import { BuyFlowDialog } from "@/components/course/BuyFlowDialog";
import { BookAddOnButton } from "@/components/course/BookAddOn";
import { bookCourseIds, useBookDeliveries } from "@/components/checkout/MyBookDeliveries";
import { useCart, type CartItem } from "@/lib/cart-store";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/use-user";
import { useIsCourseOwned } from "@/lib/use-ownership";
import { useBooks } from "@/lib/use-books";

type Props = {
  item: CartItem;
  // False for courses that are no longer sold (src/lib/sale-policy.ts):
  // owners still get "เริ่มเรียน", everyone else sees that sales are closed.
  onSale?: boolean;
  // Set while the course is announced but sales aren't open yet (the admin's
  // switch, src/lib/course-sales.ts), e.g. "เปิดขาย 15 ม.ค. 2570".
  notOpenNote?: string | null;
};

// Persist intent across login redirect
const PENDING_KEY = "warit-pending-action";

type PendingAction = {
  action: "add-to-cart" | "buy-now";
  item: CartItem;
};

export function CourseActions({ item, onSale: listedForSale = true, notOpenNote = null }: Props) {
  const onSale = listedForSale && !notOpenNote;
  const router = useRouter();
  const pathname = usePathname();
  const mounted = useHydrated();
  const { user, loading } = useUser();
  const { owned, loading: ownershipLoading } = useIsCourseOwned(item.id);
  const addItem = useCart((s) => s.addItem);
  const removeFromCart = useCart((s) => s.removeItem);
  const cartItem = useCart((s) => s.items.find((i) => i.id === item.id));
  const inCart = !!cartItem;
  const [buying, setBuying] = useState(false);
  const [buyError, setBuyError] = useState<string | null>(null);

  // Owners of a course that is no longer sold can still order its book.
  const { books, loading: bookLoading } = useBooks(onSale || owned ? [item.id] : []);
  const book = books.get(item.id) ?? null;
  // Owners who never got the book can order it on its own (once).
  const { rows: deliveries } = useBookDeliveries(owned ? user?.id : undefined);
  const bookAddOn =
    mounted && owned && book && user && deliveries && !bookCourseIds(deliveries).has(item.id) ? (
      <BookAddOnButton item={item} book={book} userId={user.id} className="w-full" />
    ) : null;
  const preorder = isPreorder(item.id);
  // The book question (and, with the book, the delivery address) comes AFTER
  // the student presses "ซื้อคอร์สนี้", in BuyFlowDialog.
  const [flowOpen, setFlowOpen] = useState(false);

  // A course without a book skips the questions: create an order for just
  // this course and go straight to the PromptPay QR.
  const startCheckout = useCallback(async () => {
    setBuying(true);
    setBuyError(null);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ items: [{ id: item.id, withBook: false }] }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.orderId) {
        setBuyError(data.message || data.error || "สร้างคำสั่งซื้อไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        setBuying(false);
        return;
      }
      router.push(`/checkout/${data.orderId}`);
    } catch {
      setBuyError("เชื่อมต่อระบบชำระเงินไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
      setBuying(false);
    }
  }, [item.id, pathname, router]);

  // "ซื้อคอร์สนี้": with a book, ask about it first; otherwise straight to QR.
  const beginPurchase = useCallback(() => {
    if (book) setFlowOpen(true);
    else void startCheckout();
  }, [book, startCheckout]);

  // If user owns this course, ensure it's not in cart
  useEffect(() => {
    if (mounted && owned && inCart) removeFromCart(item.id);
  }, [mounted, owned, inCart, removeFromCart, item.id]);

  // After login, resume pending action saved before redirect
  useEffect(() => {
    // Wait for the book lookup too, so a resumed purchase asks about the book.
    if (!mounted || loading || !user || ownershipLoading || bookLoading) return;
    try {
      const raw = localStorage.getItem(PENDING_KEY);
      if (!raw) return;
      const pending: PendingAction = JSON.parse(raw);
      if (pending.item.id !== item.id) return;
      localStorage.removeItem(PENDING_KEY);
      if (owned || !onSale) return; // nothing to buy
      if (pending.action === "buy-now") {
        // Deferred so the checkout's own state updates don't run inside this
        // effect; the pending key is already consumed, so no cleanup here.
        setTimeout(beginPurchase, 0);
      } else {
        addItem(pending.item);
      }
    } catch {
      localStorage.removeItem(PENDING_KEY);
    }
  }, [mounted, loading, user, ownershipLoading, bookLoading, owned, onSale, item.id, addItem, beginPurchase]);

  // OWNED, PRE-ORDER — the course isn't open yet.
  if (mounted && owned && preorder) {
    return (
      <div className="space-y-2">
        <div className="flex items-start gap-2 rounded-lg border border-gold-300 bg-gold-50 px-3 py-2.5">
          <CalendarClock className="h-5 w-5 flex-shrink-0 text-gold-800" />
          <div className="text-sm">
            <div className="font-semibold text-gold-900">สั่งจองคอร์สนี้แล้ว</div>
            <div className="text-xs text-gold-900/80">{PREORDER_TEXT.waiting}</div>
          </div>
        </div>
        {bookAddOn}
        <Button
          render={<Link href="/my-courses" />}
          nativeButton={false}
          variant="outline"
          className="w-full h-11 border-brand-200 text-brand-700 hover:bg-brand-50"
        >
          ดูคอร์สและหนังสือของฉัน
        </Button>
      </div>
    );
  }

  // OWNED — show "เริ่มเรียน" CTA
  if (mounted && owned) {
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2.5 mb-1">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0" />
          <div className="text-sm">
            <div className="font-semibold text-emerald-900">
              คุณเป็นเจ้าของคอร์สนี้แล้ว
            </div>
            <div className="text-xs text-emerald-700">
              เริ่มเรียนได้ทุกเมื่อ
            </div>
          </div>
        </div>
        <Button
          render={<Link href={`/learn/${item.id}`} />}
          nativeButton={false}
          className="w-full h-12 bg-brand-700 hover:bg-brand-800 text-white shadow-lg shadow-brand-700/25 text-base"
        >
          <Play className="h-4 w-4 mr-1.5" fill="currentColor" />
          เริ่มเรียนเลย
        </Button>
        {bookAddOn}
        <Button
          render={<Link href="/my-courses" />}
          nativeButton={false}
          variant="outline"
          className="w-full h-11 border-brand-200 text-brand-700 hover:bg-brand-50"
        >
          ดูคอร์สทั้งหมดของฉัน
        </Button>
      </div>
    );
  }

  // NOT OPEN YET — announced, sales start later (admin switch).
  if (listedForSale && notOpenNote) {
    return (
      <div className="flex items-start gap-2.5 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3.5">
        <CalendarClock className="mt-0.5 h-5 w-5 flex-shrink-0 text-brand-700" />
        <div>
          <div className="font-semibold text-brand-900">{notOpenNote}</div>
          <div className="mt-0.5 text-sm text-brand-800/80">ตอนนี้ยังสั่งซื้อไม่ได้ ดูรายละเอียดคอร์สไว้ก่อนได้เลย</div>
        </div>
      </div>
    );
  }

  // NOT ON SALE — the page stays up for existing students, but nothing can be bought.
  if (!onSale) {
    return (
      <div className="space-y-2">
        <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <Ban className="h-5 w-5 flex-shrink-0 text-slate-500" />
          <div className="text-sm">
            <div className="font-semibold text-slate-900">ปิดการขายแล้ว</div>
            <div className="text-xs text-slate-600">คอร์สนี้ไม่เปิดให้ซื้อในขณะนี้ ผู้ที่ซื้อไว้แล้วยังเข้าเรียนได้ตามปกติ</div>
          </div>
        </div>
        <Button
          render={<Link href="/courses" />}
          nativeButton={false}
          variant="outline"
          className="w-full h-11 border-brand-200 text-brand-700 hover:bg-brand-50"
        >
          ดูคอร์สที่เปิดขาย
        </Button>
      </div>
    );
  }

  const redirectToLogin = (pending: PendingAction) => {
    try {
      localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
    } catch {
      // localStorage may be unavailable; proceed without pending state
    }
    router.push(`/login?next=${encodeURIComponent(pathname)}`);
  };

  const handleBuyNow = () => {
    if (!user) {
      redirectToLogin({ action: "buy-now", item });
      return;
    }
    beginPurchase();
  };

  // In the cart the book is a per-course checkbox, with the address below it.
  const handleAddToCart = () => {
    if (!user) {
      redirectToLogin({ action: "add-to-cart", item });
      return;
    }
    if (!inCart) addItem(item);
  };

  // Show login-required hint when not authenticated
  const showLoginHint = mounted && !loading && !user;
  const busy = loading || ownershipLoading || bookLoading;

  return (
    <div className="space-y-3">
      {preorder && (
        <div className="flex items-start gap-2 rounded-xl border border-gold-300 bg-gold-50 px-3 py-2.5 text-sm">
          <CalendarClock className="mt-0.5 h-4 w-4 flex-shrink-0 text-gold-800" />
          <p className="text-gold-900">
            <span className="font-semibold">
              {PREORDER_TEXT.badge} {PREORDER_TEXT.deadline}
            </span>{" "}
            — {PREORDER_TEXT.notice}
          </p>
        </div>
      )}
      {book && (
        <p className="flex items-center gap-1.5 rounded-xl bg-brand-50/70 px-3 py-2 text-xs text-brand-800">
          <BookOpen className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
          มีหนังสือประกอบให้เลือกรับตอนสั่งซื้อ (+฿{book.price.toLocaleString()} รวมค่าส่ง)
        </p>
      )}
      {book && user && (
        <BuyFlowDialog open={flowOpen} onOpenChange={setFlowOpen} item={item} book={book} userId={user.id} />
      )}
      <div className="space-y-2">
        <Button
          onClick={handleBuyNow}
          disabled={busy || buying}
          className="w-full h-12 bg-brand-700 hover:bg-brand-800 text-white shadow-lg shadow-brand-700/25 text-base disabled:opacity-70"
        >
          {buying ? (
            <>
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
              กำลังสร้าง QR...
            </>
          ) : (
            <>
              <ShoppingCart className="h-4 w-4 mr-1.5" />
              {preorder ? "สั่งจองคอร์สนี้ (พรีออเดอร์)" : "ซื้อคอร์สนี้"}
            </>
          )}
        </Button>
        {buyError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
            <AlertCircle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
            <span>{buyError}</span>
          </div>
        )}
        <Button
          onClick={handleAddToCart}
          variant="outline"
          disabled={busy || (mounted && !!user && inCart)}
          className="w-full h-11 border-brand-200 text-brand-700 hover:bg-brand-50 disabled:opacity-100 disabled:bg-brand-50 disabled:border-brand-200"
        >
          {mounted && user && inCart ? (
            <>
              <Check className="h-4 w-4 mr-1.5" />
              อยู่ในตะกร้าแล้ว
            </>
          ) : (
            "เพิ่มลงตะกร้า"
          )}
        </Button>
        {showLoginHint && (
          <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500 pt-1">
            <Lock className="h-3 w-3" />
            ต้องเข้าสู่ระบบก่อนซื้อคอร์ส
          </p>
        )}
      </div>
    </div>
  );
}
