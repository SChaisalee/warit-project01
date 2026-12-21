"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Clock,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Loader2,
  ArrowLeft,
  AlertCircle,
  ChevronRight,
  Sparkles,
  Smartphone,
  Download,
  RotateCw,
  BookOpen,
  Truck,
} from "lucide-react";
import { formatAddress, type ShippingAddress } from "@/lib/shipping";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/use-user";
import { useCart } from "@/lib/cart-store";
import { DeliveryProgress } from "@/components/checkout/DeliveryProgress";
import { RefundNote } from "@/components/checkout/RefundNote";
import { isPreorder, PREORDER_TEXT } from "@/lib/preorder";
import { ConfirmDeliveryButton } from "@/components/checkout/ConfirmDeliveryButton";
import { ThemeExplorer } from "@/components/layout/ThemeExplorer";
import { OpenChatCard, useOpenChatLinks } from "@/components/community/OpenChat";

type OrderRow = {
  id: string;
  user_id: string;
  total_amount: number;
  status: "pending" | "paid" | "failed" | "expired" | "cancelled";
  qr_image_url: string | null;
  expires_at: string | null;
  paid_at: string | null;
  omise_charge_id: string | null;
  payment_provider?: "omise" | "stripe";
  shipping_address: ShippingAddress | null;
  shipping_status: string | null;
  tracking_number: string | null;
};

type OrderItemRow = {
  course_id: number;
  course_title: string;
  price: number;
  book_title: string | null;
  book_price: number;
  book_qty: number;
  // Only the book, for a course bought in an earlier order (price is 0).
  book_only?: boolean;
};

function OrderLines({ items }: { items: OrderItemRow[] }) {
  return (
    <>
      {items.map((it) => (
        <div key={it.course_id} className="space-y-1.5 text-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 font-medium text-slate-900 line-clamp-2">
              {it.book_only ? `หนังสือสำหรับคอร์ส ${it.course_title}` : it.course_title}
            </div>
            {!it.book_only && (
              <div className="whitespace-nowrap text-slate-700">฿{(it.price / 100).toLocaleString()}</div>
            )}
          </div>
          {it.book_qty > 0 && (
            <div className="flex items-start justify-between gap-3 text-slate-600">
              <div className="flex min-w-0 items-start gap-1.5">
                <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
                <span className="line-clamp-2">
                  {it.book_title}
                  {it.book_qty > 1 ? ` × ${it.book_qty}` : ""}
                </span>
              </div>
              <div className="whitespace-nowrap">฿{((it.book_price * it.book_qty) / 100).toLocaleString()}</div>
            </div>
          )}
        </div>
      ))}
    </>
  );
}

function DeliveryAddress({ address }: { address: ShippingAddress }) {
  return (
    <div className="rounded-2xl bg-brand-50/70 p-4 text-left text-sm">
      <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-900">
        <Truck className="h-4 w-4 text-brand-700" />
        จัดส่งหนังสือไปที่
      </div>
      <p className="text-slate-700">
        {address.recipient_name} · {address.phone}
      </p>
      <p className="text-slate-600">{formatAddress(address)}</p>
      {address.note && <p className="mt-1 text-xs text-slate-500">หมายเหตุ: {address.note}</p>}
    </div>
  );
}

export default function CheckoutPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const router = useRouter();
  const { user, loading: userLoading } = useUser();
  const clearCart = useCart((s) => s.clear);

  const [order, setOrder] = useState<OrderRow | null>(null);
  const [items, setItems] = useState<OrderItemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qrBlobUrl, setQrBlobUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);
  // Bumped by the "retry" button to re-run the QR fetch.
  const [qrAttempt, setQrAttempt] = useState(0);
  const [savingQr, setSavingQr] = useState(false);
  // Clock for the QR countdown, ticked once a second while there is one.
  const [now, setNow] = useState(() => Date.now());

  // Redirect if not logged in
  useEffect(() => {
    if (!userLoading && !user) router.replace(`/login?next=/checkout/${orderId}`);
  }, [user, userLoading, router, orderId]);

  // Initial fetch
  useEffect(() => {
    if (!user || !orderId) return;
    let active = true;
    (async () => {
      const { data: o, error: oe } = await supabase
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .single();
      if (!active) return;
      if (oe || !o) {
        setError("ไม่พบคำสั่งซื้อนี้ หรือคุณไม่มีสิทธิ์เข้าถึง");
        setLoading(false);
        return;
      }
      setOrder(o as OrderRow);
      setNow(Date.now());

      const { data: its } = await supabase
        .from("order_items")
        .select("course_id,course_title,price,book_title,book_price,book_qty,book_only")
        .eq("order_id", orderId);
      if (!active) return;
      setItems((its as OrderItemRow[]) ?? []);
      setLoading(false);

      // If order is already paid, clear the cart locally
      if ((o as OrderRow).status === "paid") clearCart();
    })();
    return () => {
      active = false;
    };
  }, [user, orderId, clearCart]);

  // Realtime subscription: react to status changes
  useEffect(() => {
    if (!orderId) return;
    const channel = supabase
      .channel(`order:${orderId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `id=eq.${orderId}`,
        },
        (payload) => {
          const next = payload.new as OrderRow;
          setOrder(next);
          if (next.status === "paid") clearCart();
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId, clearCart]);

  // Fallback for Realtime: mobile browsers often drop the socket while the
  // user is in their banking app. Poll while pending, and re-check as soon as
  // the tab becomes visible again.
  const isPending = order?.status === "pending";
  const isStripe = order?.payment_provider === "stripe";
  useEffect(() => {
    if (!isPending || !orderId) return;
    let active = true;
    const check = async () => {
      // Stripe orders: ask the server to re-check the PaymentIntent first, so
      // a slow or missed webhook can't leave the student waiting.
      if (isStripe) {
        try {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (session) {
            await fetch(`/api/orders/${orderId}/sync`, {
              method: "POST",
              headers: { Authorization: `Bearer ${session.access_token}` },
            });
          }
        } catch {
          // the plain status read below still runs
        }
      }
      if (!active) return;
      const { data } = await supabase
        .from("orders")
        .select("*")
        .eq("id", orderId)
        .single();
      if (!active || !data) return;
      const next = data as OrderRow;
      if (next.status !== "pending") {
        setOrder(next);
        if (next.status === "paid") clearCart();
      }
    };
    const id = setInterval(check, 5000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      active = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [isPending, isStripe, orderId, clearCart]);

  // Countdown
  const expiresAt = order?.expires_at ?? null;
  useEffect(() => {
    if (!expiresAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [expiresAt]);
  const secondsLeft = expiresAt
    ? Math.max(0, Math.floor((new Date(expiresAt).getTime() - now) / 1000))
    : null;

  // Fetch QR image with auth + create blob URL (img tag can't send Bearer header)
  useEffect(() => {
    if (!order?.qr_image_url || !order?.id) return;
    let active = true;
    let createdUrl: string | null = null;
    (async () => {
      setQrError(false);
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session || !active) return;
        const res = await fetch(`/api/qr/${order.id}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (!res.ok) {
          if (active) setQrError(true);
          return;
        }
        const blob = await res.blob();
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setQrBlobUrl(createdUrl);
      } catch {
        if (active) setQrError(true);
      }
    })();
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [order?.qr_image_url, order?.id, qrAttempt]);

  // Paying on the same phone means the QR can't be scanned from the screen —
  // save it as a PNG so it can be opened from the banking app's gallery.
  const handleSaveQr = async () => {
    if (!qrBlobUrl || !order) return;
    setSavingQr(true);
    try {
      const png = await qrToPng(qrBlobUrl);
      const fileName = `warit-qr-${order.id.slice(0, 8)}.png`;
      const file = new File([png], fileName, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        const url = URL.createObjectURL(png);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch {
      // User dismissed the share sheet — nothing to do.
    } finally {
      setSavingQr(false);
    }
  };

  if (userLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 text-brand-600 animate-spin" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <ErrorState message={error ?? "ไม่พบคำสั่งซื้อ"} />
    );
  }

  if (order.status === "paid") {
    return <SuccessState order={order} items={items} />;
  }

  if (order.status === "expired" || order.status === "cancelled") {
    return (
      <ErrorState
        message={
          order.status === "expired"
            ? "QR Code หมดอายุแล้ว กรุณาทำรายการใหม่"
            : "QR นี้ถูกยกเลิกแล้ว เพราะมีการสร้างรายการใหม่ของคอร์สเดียวกัน กรุณาชำระด้วย QR ล่าสุด หรือดูที่หน้า คอร์สของฉัน"
        }
      />
    );
  }

  if (order.status === "failed") {
    return (
      <ErrorState message="การชำระเงินไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" />
    );
  }

  // The QR stops working at expires_at even if the webhook hasn't flipped
  // the order yet — don't let anyone scan a dead code.
  if (secondsLeft !== null && secondsLeft <= 0) {
    return (
      <ErrorState message="QR Code หมดอายุแล้ว กลับไปที่ตะกร้าเพื่อสร้าง QR ใหม่" />
    );
  }

  const totalBaht = order.total_amount / 100;
  const expired = secondsLeft !== null && secondsLeft <= 0;

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      <div className="border-b border-white/10">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-4">
          <nav className="flex items-center gap-1.5 text-sm text-night-muted">
            <Link href="/" className="hover:text-night-ink transition-colors">
              หน้าแรก
            </Link>
            <ChevronRight className="h-4 w-4" />
            <Link
              href="/cart"
              className="hover:text-night-ink transition-colors"
            >
              ตะกร้า
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="text-night-ink font-medium">ชำระเงิน</span>
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="grid grid-cols-1 lg:grid-cols-5 gap-8"
        >
          {/* QR side */}
          <div className="lg:col-span-3">
            <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-white/80 shadow-xl shadow-slate-900/5 p-6 sm:p-8">
              <div className="flex items-center justify-between mb-6">
                <Badge className="bg-white/70 text-brand-800 border border-white/80 backdrop-blur-md hover:bg-white/70">
                  <Sparkles className="h-3 w-3 mr-1" />
                  PromptPay
                </Badge>
                {secondsLeft !== null && !expired && (
                  <div className="flex items-center gap-1.5 text-sm text-slate-600">
                    <Clock className="h-4 w-4" />
                    หมดอายุใน{" "}
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {Math.floor(secondsLeft / 60)}:
                      {String(secondsLeft % 60).padStart(2, "0")}
                    </span>
                  </div>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2 text-center">
                สแกน QR เพื่อชำระเงิน
              </h1>
              <p className="text-center text-slate-600 mb-4">
                ใช้แอปธนาคารใดก็ได้ที่รองรับ PromptPay
              </p>
              <RefundNote
                withBook={items.some((it) => it.book_qty > 0)}
                bookOnly={items.length > 0 && items.every((it) => it.book_only)}
                preorder={items.length > 0 && items.every((it) => isPreorder(it.course_id))}
                className="mx-auto mb-6 max-w-md"
              />

              <div className="flex justify-center mb-6">
                <div className="relative">
                  <div className="absolute -inset-2 rounded-3xl bg-gradient-to-br from-brand-200 to-brand-400 opacity-50 blur-xl" />
                  <div className="relative bg-white rounded-2xl border-4 border-brand-700 p-3 shadow-lg">
                    {qrBlobUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={qrBlobUrl}
                        alt="PromptPay QR Code"
                        className="w-64 h-64 sm:w-72 sm:h-72 object-contain"
                      />
                    ) : qrError ? (
                      <div className="w-64 h-64 sm:w-72 sm:h-72 flex flex-col items-center justify-center gap-3 text-center px-4">
                        <AlertCircle className="h-8 w-8 text-red-500" />
                        <div className="text-sm text-slate-600">
                          โหลด QR ไม่สำเร็จ
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setQrAttempt((n) => n + 1)}
                          className="h-11 border-brand-200 text-brand-700"
                        >
                          <RotateCw className="h-4 w-4 mr-1.5" />
                          โหลด QR อีกครั้ง
                        </Button>
                      </div>
                    ) : (
                      <div className="w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center">
                        <Loader2 className="h-10 w-10 text-brand-600 animate-spin" />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {qrBlobUrl && (
                <div className="flex flex-col items-center gap-1.5 mb-6">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSaveQr}
                    disabled={savingQr}
                    className="h-11 px-5 border-brand-200 text-brand-700 hover:bg-brand-50"
                  >
                    {savingQr ? (
                      <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4 mr-1.5" />
                    )}
                    บันทึก QR
                  </Button>
                  <p className="text-xs text-slate-500 text-center">
                    จ่ายด้วยมือถือเครื่องนี้? บันทึก QR แล้วเลือกรูปจากแอปธนาคาร
                  </p>
                </div>
              )}

              <div className="text-center mb-6">
                <div className="text-sm text-slate-500 mb-1">ยอดชำระ</div>
                <div className="text-4xl font-bold text-brand-700">
                  ฿{totalBaht.toLocaleString()}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-100 p-4 flex items-start gap-3 mb-5">
                <Loader2 className="h-5 w-5 text-brand-600 animate-spin mt-0.5 flex-shrink-0" />
                <div className="flex-1 text-sm">
                  <div className="font-semibold text-slate-900 mb-0.5">
                    กำลังรอการชำระเงิน
                  </div>
                  <div className="text-slate-600">
                    หน้านี้จะอัปเดตอัตโนมัติเมื่อเราได้รับเงิน
                    ไม่จำเป็นต้องรีเฟรช
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <Step icon={Smartphone} text="เปิดแอปธนาคาร" />
                <Step icon={CheckCircle2} text="สแกน QR" active />
                <Step icon={ShieldCheck} text="ยืนยันการจ่าย" />
              </div>
            </div>
          </div>

          {/* Order summary */}
          <aside className="lg:col-span-2">
            <div className="lg:sticky lg:top-24 bg-white/90 backdrop-blur-md rounded-3xl border border-white/80 p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 mb-4">
                รายละเอียดคำสั่งซื้อ
              </h2>
              <div className="space-y-3 pb-4 border-b border-slate-100">
                <OrderLines items={items} />
              </div>
              {order.shipping_address && (
                <div className="pt-4">
                  <DeliveryAddress address={order.shipping_address} />
                </div>
              )}

              <div className="flex items-baseline justify-between py-4">
                <span className="font-semibold text-slate-700">ยอดรวม</span>
                <span className="text-2xl font-bold text-brand-700">
                  ฿{totalBaht.toLocaleString()}
                </span>
              </div>

              <div className="text-xs text-slate-500 mb-4">
                ID คำสั่งซื้อ:{" "}
                <code className="bg-slate-100 px-1.5 py-0.5 rounded">
                  {order.id.slice(0, 8)}
                </code>
              </div>

              <Button
                render={<Link href="/cart" />}
                nativeButton={false}
                variant="outline"
                className="w-full border-slate-200 text-slate-700"
              >
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                กลับไปที่ตะกร้า
              </Button>

              <div className="flex items-center justify-center gap-1.5 mt-4 text-xs text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                ชำระผ่าน Stripe — ปลอดภัย 100%
              </div>
            </div>
          </aside>
        </motion.div>
      </div>
    </div>
  );
}

function Step({
  icon: Icon,
  text,
  active = false,
}: {
  icon: React.ComponentType<{ className?: string }>;
  text: string;
  active?: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center gap-2 rounded-xl p-3 ${
        active ? "bg-brand-50 border border-brand-200" : "bg-slate-50"
      }`}
    >
      <Icon
        className={`h-5 w-5 ${active ? "text-brand-700" : "text-slate-400"}`}
      />
      <div
        className={`text-xs font-medium ${
          active ? "text-brand-700" : "text-slate-600"
        }`}
      >
        {text}
      </div>
    </div>
  );
}

function SuccessState({
  order: initialOrder,
  items,
}: {
  order: OrderRow;
  items: OrderItemRow[];
}) {
  // Local copy so a delivery confirmation updates the steps in place.
  const [order, setOrder] = useState<OrderRow>(initialOrder);
  // A book bought later for a course the student already had: nothing new to
  // start learning, so the page points to the book's delivery instead.
  const booksOnly = items.length > 0 && items.every((it) => it.book_only);
  const courseItems = items.filter((it) => !it.book_only);
  const preorderOnly = courseItems.length > 0 && courseItems.every((it) => isPreorder(it.course_id));
  // The course's LINE group: the first thing to do after paying.
  const chats = useOpenChatLinks(
    courseItems.map((it) => it.course_id),
    true
  );
  const chatItems = courseItems.filter((it) => chats[it.course_id]);
  return (
    <div className="min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="bg-white/90 backdrop-blur-md rounded-3xl border border-white/80 shadow-xl shadow-emerald-700/10 p-8 sm:p-12 text-center"
          >
            <motion.div
              initial={{ scale: 0, rotate: -45 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", delay: 0.2, duration: 0.6 }}
              className="mx-auto mb-6 w-fit"
            >
              <ThemeExplorer pose="cheer" className="h-32" />
            </motion.div>

            <h1 className="text-3xl sm:text-4xl font-bold text-brand-900 mb-3">
              ชำระเงินสำเร็จ! 🎉
            </h1>
            <p className="text-slate-600 mb-8 text-lg">
              {booksOnly
                ? "เราจะจัดส่งหนังสือให้เร็วที่สุด ติดตามสถานะได้ที่หน้า หนังสือของฉัน"
                : preorderOnly
                  ? PREORDER_TEXT.waiting
                  : "ขอบคุณที่ร่วมเรียนกับเรา คุณสามารถเริ่มเรียนได้ทันที"}
            </p>

            <div className="bg-slate-50 rounded-2xl p-5 mb-6 text-left">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-500 mb-2">
                {booksOnly ? "หนังสือที่สั่ง" : `คอร์สของคุณ (${courseItems.length})`}
              </div>
              <ul className="space-y-2">
                {courseItems.map((it) => (
                  <li
                    key={it.course_id}
                    className="flex items-center gap-2 text-sm text-slate-700"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                    <span className="line-clamp-1">{it.course_title}</span>
                  </li>
                ))}
              </ul>
              {items.some((it) => it.book_qty > 0) && (
                <ul className={courseItems.length > 0 ? "mt-2 space-y-2" : "space-y-2"}>
                  {items
                    .filter((it) => it.book_qty > 0)
                    .map((it) => (
                      <li key={`book-${it.course_id}`} className="flex items-center gap-2 text-sm text-slate-700">
                        <BookOpen className="h-4 w-4 flex-shrink-0 text-brand-600" />
                        <span className="line-clamp-1">{it.book_title}</span>
                      </li>
                    ))}
                </ul>
              )}
              <div className="flex justify-between mt-4 pt-3 border-t border-slate-200 text-sm">
                <span className="text-slate-600">ยอดชำระ</span>
                <span className="font-bold text-slate-900">
                  ฿{(order.total_amount / 100).toLocaleString()}
                </span>
              </div>
            </div>
            {chatItems.length > 0 && (
              <div className="mb-6 space-y-3">
                {chatItems.map((it) => (
                  <OpenChatCard
                    key={it.course_id}
                    url={chats[it.course_id]}
                    courseTitle={chatItems.length > 1 ? it.course_title : undefined}
                  />
                ))}
              </div>
            )}
            {order.shipping_address && (
              <div className="mb-6">
                <div className="mb-3 rounded-2xl border border-brand-100 bg-brand-50/40 p-4">
                  <DeliveryProgress status={order.shipping_status} trackingNumber={order.tracking_number} />
                  {order.shipping_status === "shipping" && (
                    <ConfirmDeliveryButton
                      orderId={order.id}
                      onConfirmed={() => setOrder((o) => ({ ...o, shipping_status: "delivered" }))}
                    />
                  )}
                </div>
                <DeliveryAddress address={order.shipping_address} />
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                render={<Link href={booksOnly ? "/my-courses?tab=books" : "/my-courses"} />}
                nativeButton={false}
                size="lg"
                className="bg-brand-700 hover:bg-brand-800 text-white px-6 h-12"
              >
                {booksOnly ? "ดูหนังสือของฉัน" : preorderOnly ? "ไปที่คอร์สของฉัน" : "เริ่มเรียนเลย"}
              </Button>
              <Button
                render={<Link href="/courses" />}
                nativeButton={false}
                size="lg"
                variant="outline"
                className="border-brand-200 text-brand-700 hover:bg-brand-50 px-6 h-12"
              >
                ดูคอร์สเพิ่ม
              </Button>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-white/80 shadow-xl shadow-slate-900/5 p-8 sm:p-12 text-center">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-red-100 flex items-center justify-center mb-5">
            <XCircle className="h-9 w-9 text-red-600" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-3">
            เกิดปัญหา
          </h1>
          <div className="flex items-start gap-2 mb-8 max-w-md mx-auto bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700 text-left">
            <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <span>{message}</span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Button
              render={<Link href="/cart" />}
              nativeButton={false}
              className="bg-brand-700 hover:bg-brand-800 text-white"
            >
              <ArrowLeft className="h-4 w-4 mr-1.5" />
              กลับไปที่ตะกร้า
            </Button>
            <Button
              render={<Link href="/courses" />}
              nativeButton={false}
              variant="outline"
              className="border-brand-200 text-brand-700"
            >
              เลือกคอร์สใหม่
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Render the QR (PNG from Stripe) onto a white canvas and export a PNG,
// since banking apps can only read QR codes from gallery images.
async function qrToPng(src: string): Promise<Blob> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const size = 1024;
  const pad = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, pad, pad, size - pad * 2, size - pad * 2);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png")
  );
}
