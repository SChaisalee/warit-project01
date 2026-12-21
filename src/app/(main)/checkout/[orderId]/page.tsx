"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Clock,
  ShieldCheck,
  CheckCircle2,
  Loader2,
  ArrowLeft,
  AlertCircle,
  ChevronRight,
  Sparkles,
  Smartphone,
  Download,
  RotateCw,
} from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/use-user";
import { useAuth } from "@/lib/auth-context";
import { useCart } from "@/lib/cart-store";
import { RefundNote } from "@/components/checkout/RefundNote";
import { isPreorder } from "@/lib/preorder";
import { type OrderRow, type OrderItemRow } from "./_components/types";
import { OrderLines, DeliveryAddress, Step, ErrorState } from "./_components/OrderParts";
import { SuccessState } from "./_components/SuccessState";
import { qrToPng } from "./_components/qr-png";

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

  // Paid: the webhook granted the courses in the same transaction, so re-read
  // entitlements now (My courses / learn pages then open without a reload).
  const { refresh: refreshAuth } = useAuth();
  const paid = order?.status === "paid";
  useEffect(() => {
    if (paid) void refreshAuth();
  }, [paid, refreshAuth]);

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

