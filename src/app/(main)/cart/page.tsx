"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useHydrated } from "@/lib/use-hydrated";
import {
  Trash2,
  ChevronRight,
  ArrowLeft,
  ShieldCheck,
  Tag,
  BookOpen,
  Lock,
  Loader2,
  AlertCircle,
  Ban,
  Truck,
  MapPin,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import { ShippingForm } from "@/components/checkout/ShippingForm";
import { RefundNote } from "@/components/checkout/RefundNote";
import { isPreorder } from "@/lib/preorder";
import { BookCover } from "@/components/course/BookOption";
import { useCart } from "@/lib/cart-store";
import { useUser } from "@/lib/use-user";
import { useBooks } from "@/lib/use-books";
import { supabase } from "@/lib/supabase";
import { normalizeCourseColor } from "@/lib/courses-db";
import { isStaticCourseOnSale } from "@/lib/sale-policy";
import { loadSaleStates, type SaleState } from "@/lib/course-sales";
import { courses as staticCatalog } from "@/lib/data";
import {
  EMPTY_SHIPPING,
  normalizeShipping,
  validateShipping,
  type ShippingAddress,
  type ShippingField,
} from "@/lib/shipping";
import { ThemeExplorer } from "@/components/layout/ThemeExplorer";

const isOnSale = (id: number) => id >= 100 || isStaticCourseOnSale(id);

export default function CartPage() {
  const router = useRouter();
  const mounted = useHydrated();
  const savedItems = useCart((s) => s.items);
  // Prices saved in the cart can be out of date (e.g. a new pre-order price);
  // show the catalog's current price. The server re-prices at checkout anyway.
  const items = useMemo(
    () =>
      savedItems.map((i) => {
        const current = staticCatalog.find((c) => c.id === i.id);
        return current ? { ...i, price: current.price, originalPrice: current.originalPrice } : i;
      }),
    [savedItems]
  );
  const removeItem = useCart((s) => s.removeItem);
  const setWithBook = useCart((s) => s.setWithBook);
  const clear = useCart((s) => s.clear);
  const { user, loading: userLoading } = useUser();
  const { books, loading: booksLoading } = useBooks(items.map((i) => i.id));

  // Static courses can be announced before sales open (admin switch); the
  // server refuses them at checkout, this just says so up front.
  const staticKey = items.filter((i) => i.id < 100).map((i) => i.id).join(",");
  const [saleStates, setSaleStates] = useState<Map<number, SaleState>>(new Map());
  useEffect(() => {
    if (!staticKey) return;
    let active = true;
    loadSaleStates(supabase, staticKey.split(",").map(Number))
      .then((m) => {
        if (active) setSaleStates(m);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [staticKey]);

  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [shipping, setShipping] = useState<ShippingAddress>(EMPTY_SHIPPING);
  const [shippingErrors, setShippingErrors] = useState<Partial<Record<ShippingField, string>>>({});
  const [prefilled, setPrefilled] = useState(false);
  const shippingRef = useRef<HTMLElement>(null);

  // A book only counts once we know it's actually on sale for that course.
  const lines = useMemo(
    () =>
      items.map((item) => {
        const book = books.get(item.id) ?? null;
        const sale = saleStates.get(item.id);
        const notOpenNote = sale && !sale.isOpen ? sale.note : null;
        return { item, book, withBook: !!item.withBook && !!book, onSale: isOnSale(item.id) && !notOpenNote, notOpenNote };
      }),
    [items, books, saleStates]
  );
  const needsShipping = lines.some((l) => l.withBook);
  const offSale = lines.filter((l) => !l.onSale);

  // Prefill the last address this student used (they still review it).
  useEffect(() => {
    if (!user || !needsShipping || prefilled) return;
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("user_shipping_addresses")
        .select("address")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!active) return;
      setPrefilled(true);
      if (data?.address) {
        setShipping((cur) =>
          Object.values(cur).some(Boolean) ? cur : normalizeShipping(data.address as Partial<ShippingAddress>)
        );
      }
    })();
    return () => {
      active = false;
    };
  }, [user, needsShipping, prefilled]);

  // Arriving from "ซื้อพร้อมหนังสือ": bring the address form into view.
  useEffect(() => {
    if (!mounted || !needsShipping || window.location.hash !== "#shipping") return;
    shippingRef.current?.scrollIntoView({ block: "start" });
  }, [mounted, needsShipping]);

  const handleCheckout = async () => {
    if (!user) {
      router.push("/login?next=/cart");
      return;
    }
    setCheckoutError(null);
    if (offSale.length > 0) {
      setCheckoutError(
        offSale.some((l) => l.notOpenNote)
          ? "มีคอร์สที่ยังไม่เปิดขายในตะกร้า กรุณานำออกก่อนชำระเงิน"
          : "มีคอร์สที่ปิดการขายแล้วในตะกร้า กรุณานำออกก่อนชำระเงิน"
      );
      return;
    }
    let shippingPayload: ShippingAddress | undefined;
    if (needsShipping) {
      const checked = validateShipping(shipping);
      if (!checked.ok) {
        setShippingErrors(checked.errors);
        setCheckoutError("กรุณากรอกที่อยู่จัดส่งให้ครบและถูกต้องก่อนชำระเงิน");
        shippingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      setShippingErrors({});
      shippingPayload = checked.value;
    }
    setCheckingOut(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.push("/login?next=/cart");
        return;
      }
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          items: lines.map((l) => ({ id: l.item.id, withBook: l.withBook })),
          shipping: shippingPayload,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.error === "shipping_invalid" && data.fields) setShippingErrors(data.fields);
        setCheckoutError(data.message || data.error || "ไม่สามารถเริ่มการชำระเงินได้");
        return;
      }
      router.push(`/checkout/${data.orderId}`);
    } catch {
      setCheckoutError("เชื่อมต่อระบบชำระเงินไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setCheckingOut(false);
    }
  };

  const showLoginHint = mounted && !userLoading && !user;

  const subtotal = items.reduce((sum, i) => sum + i.originalPrice, 0);
  const coursesTotal = items.reduce((sum, i) => sum + i.price, 0);
  const savings = subtotal - coursesTotal;
  const booksTotal = lines.reduce((sum, l) => sum + (l.withBook && l.book ? l.book.price : 0), 0);
  const booksCount = lines.filter((l) => l.withBook).length;
  const total = coursesTotal + booksTotal;
  const isEmpty = mounted && items.length === 0;

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      {/* Breadcrumb */}
      <div className="border-b border-white/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4">
          <nav className="flex items-center gap-1.5 text-sm text-night-muted">
            <Link href="/" className="hover:text-night-ink transition-colors">
              หน้าแรก
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="text-night-ink font-medium">ตะกร้าสินค้า</span>
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <div className="flex items-end justify-between mb-8">
          <div>
            <h1 className="text-3xl lg:text-4xl font-bold text-night-ink mb-2">
              ตะกร้าสินค้า
            </h1>
            <p className="text-night-body">
              {mounted ? `${items.length} คอร์สในตะกร้า` : "กำลังโหลด..."}
            </p>
          </div>
          {mounted && items.length > 0 && (
            <button
              onClick={clear}
              className="text-sm text-night-muted hover:text-red-300 transition-colors"
            >
              ล้างตะกร้า
            </button>
          )}
        </div>

        {isEmpty ? (
          <EmptyCart />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Items list */}
            <div className="lg:col-span-2 space-y-3">
              <AnimatePresence initial={false}>
                {lines.map(({ item, book, withBook, onSale, notOpenNote }) => (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20, transition: { duration: 0.2 } }}
                    transition={{ duration: 0.3 }}
                    className="bg-white/90 backdrop-blur-md rounded-3xl border border-white/80 p-4 sm:p-5 shadow-sm hover:shadow-md hover:border-brand-200 transition-all"
                  >
                    <div className="flex gap-4">
                      <Link
                        href={`/courses/${item.id}`}
                        className={`relative shrink-0 w-28 sm:w-40 aspect-video rounded-xl overflow-hidden bg-gradient-to-br ${normalizeCourseColor(item.color)} flex items-center justify-center group`}
                      >
                        <BookOpen
                          className="h-8 w-8 sm:h-10 sm:w-10 text-white/40 group-hover:scale-110 transition-transform"
                          strokeWidth={1.5}
                        />
                      </Link>

                      <div className="flex-1 min-w-0 flex flex-col">
                        <div className="text-xs text-brand-700 font-medium mb-1">
                          {item.category}
                        </div>
                        <Link
                          href={`/courses/${item.id}`}
                          className="font-semibold text-slate-900 leading-snug hover:text-brand-700 transition-colors line-clamp-2"
                        >
                          {item.title}
                        </Link>
                        <div className="text-sm text-slate-500 mt-1">
                          โดย {item.instructor}
                        </div>
                        {!onSale && (
                          <div className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                            <Ban className="h-3.5 w-3.5" />
                            {notOpenNote ? `${notOpenNote} — กรุณานำออกจากตะกร้า` : "ปิดการขายแล้ว — กรุณานำออกจากตะกร้า"}
                          </div>
                        )}

                        <div className="flex items-end justify-between mt-auto pt-3">
                          <div className="flex items-baseline gap-2">
                            <span className="text-lg font-bold text-brand-700">
                              ฿{item.price.toLocaleString()}
                            </span>
                            {item.originalPrice > item.price && (
                              <span className="text-xs text-slate-400 line-through">
                                ฿{item.originalPrice.toLocaleString()}
                              </span>
                            )}
                          </div>
                          <button
                            onClick={() => removeItem(item.id)}
                            className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-red-600 transition-colors"
                            aria-label="ลบออกจากตะกร้า"
                          >
                            <Trash2 className="h-4 w-4" />
                            <span className="hidden sm:inline">ลบ</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {onSale && book && (
                      <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-2xl border border-brand-100 bg-brand-50/60 p-3 transition-colors hover:border-brand-200 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-700">
                        <input
                          type="checkbox"
                          checked={withBook}
                          onChange={(e) => setWithBook(item.id, e.target.checked)}
                          className="h-5 w-5 shrink-0 accent-brand-700"
                        />
                        <BookCover book={book} className="w-10" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-slate-900">รับหนังสือ: {book.title}</span>
                          <span className="block text-xs text-slate-600">จัดส่งถึงบ้าน รวมค่าส่งแล้ว</span>
                        </span>
                        <span className="text-sm font-bold text-brand-700">+฿{book.price.toLocaleString()}</span>
                      </label>
                    )}
                    {onSale && item.withBook && !book && !booksLoading && (
                      <p className="mt-3 text-xs text-amber-700">
                        หนังสือของคอร์สนี้ยังไม่เปิดจำหน่าย คำสั่งซื้อนี้จะไม่รวมหนังสือ
                      </p>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>

              {mounted && needsShipping && (
                <section
                  id="shipping"
                  ref={shippingRef}
                  aria-labelledby="shipping-title"
                  className="scroll-mt-24 rounded-3xl border border-white/80 bg-white/90 p-5 shadow-sm backdrop-blur-md sm:p-6"
                >
                  <div className="mb-5 flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 id="shipping-title" className="text-lg font-bold text-slate-900">
                        ที่อยู่จัดส่งหนังสือ
                      </h2>
                      <p className="text-sm text-slate-600">
                        กรอกให้ครบก่อนชำระเงิน เราจะสร้าง QR หลังจากตรวจที่อยู่แล้ว
                      </p>
                    </div>
                  </div>
                  <ShippingForm
                    value={shipping}
                    onChange={(next) => {
                      setShipping(next);
                      if (Object.keys(shippingErrors).length > 0) setShippingErrors({});
                    }}
                    errors={shippingErrors}
                    disabled={checkingOut}
                  />
                </section>
              )}

              <Link
                href="/courses"
                className="inline-flex items-center gap-1.5 text-sm text-night-accent hover:text-night-ink hover:underline mt-4 font-medium"
              >
                <ArrowLeft className="h-4 w-4" />
                เลือกคอร์สเพิ่มเติม
              </Link>
            </div>

            {/* Summary */}
            <aside>
              <div className="lg:sticky lg:top-24">
                <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-white/80 p-6 shadow-xl shadow-slate-900/5">
                  <h2 className="text-lg font-bold text-slate-900 mb-5">
                    สรุปคำสั่งซื้อ
                  </h2>

                  <div className="space-y-3 text-sm pb-5 border-b border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">
                        คอร์สเรียน ({items.length} คอร์ส)
                      </span>
                      <span className="text-slate-700">
                        ฿{subtotal.toLocaleString()}
                      </span>
                    </div>
                    {savings > 0 && (
                      <div className="flex items-center justify-between text-emerald-600">
                        <span className="flex items-center gap-1.5">
                          <Tag className="h-3.5 w-3.5" />
                          ส่วนลด
                        </span>
                        <span className="font-medium">
                          -฿{savings.toLocaleString()}
                        </span>
                      </div>
                    )}
                    {booksCount > 0 && (
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-slate-600">
                          <Truck className="h-3.5 w-3.5" />
                          หนังสือ ({booksCount} เล่ม รวมค่าส่ง)
                        </span>
                        <span className="text-slate-700">+฿{booksTotal.toLocaleString()}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-baseline justify-between py-5">
                    <span className="text-slate-700 font-semibold">
                      ยอดชำระทั้งหมด
                    </span>
                    <span className="text-2xl font-bold text-brand-700">
                      ฿{total.toLocaleString()}
                    </span>
                  </div>

                  <RefundNote
                    withBook={needsShipping}
                    preorder={items.length > 0 && items.every((i) => isPreorder(i.id))}
                    className="mb-3"
                  />
                  <Button
                    onClick={handleCheckout}
                    disabled={userLoading || checkingOut || booksLoading}
                    className="w-full h-12 bg-brand-700 hover:bg-brand-800 text-white shadow-lg shadow-brand-700/25 text-base disabled:opacity-70"
                  >
                    {checkingOut ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                        กำลังสร้าง QR...
                      </>
                    ) : showLoginHint ? (
                      <>
                        <Lock className="h-4 w-4 mr-1.5" />
                        เข้าสู่ระบบเพื่อชำระเงิน
                      </>
                    ) : (
                      "ดำเนินการชำระเงิน"
                    )}
                  </Button>

                  {showLoginHint && (
                    <p className="text-center text-xs text-slate-500 mt-2">
                      ต้องเข้าสู่ระบบก่อนชำระเงิน
                    </p>
                  )}

                  {checkoutError && (
                    <div role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                      <AlertCircle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
                      <span>{checkoutError}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-center gap-1.5 mt-4 text-xs text-slate-500">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    ชำระผ่าน QR พร้อมเพย์ อย่างปลอดภัย
                  </div>
                </div>

              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}

function EmptyCart() {
  return (
    <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-white/80 p-10 sm:p-16 text-center max-w-2xl mx-auto">
      <ThemeExplorer pose="wave" className="h-28 mb-6" />
      <h2 className="text-2xl font-bold text-slate-900 mb-2">
        ตะกร้าของคุณว่างเปล่า
      </h2>
      <p className="text-slate-600 mb-8 max-w-md mx-auto">
        ยังไม่มีคอร์สในตะกร้า ไปเลือกคอร์สที่คุณสนใจได้เลย
        เริ่มต้นเส้นทางการเรียนรู้ของคุณวันนี้
    </p>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Button
          render={<Link href="/courses" />}
          nativeButton={false}
          className="h-11 px-6 bg-brand-700 hover:bg-brand-800 text-white"
        >
          ดูคอร์สทั้งหมด
        </Button>
        <Button
          render={<Link href="/" />}
          nativeButton={false}
          variant="outline"
          className="h-11 px-6 border-brand-200 text-brand-700 hover:bg-brand-50"
        >
          กลับหน้าหลัก
        </Button>
      </div>
    </div>
  );
}
