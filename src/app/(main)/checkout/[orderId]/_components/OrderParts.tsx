import Link from "next/link";
import {
  XCircle,
  ArrowLeft,
  AlertCircle,
  BookOpen,
  Truck,
} from "lucide-react";
import { formatAddress, type ShippingAddress } from "@/lib/shipping";
import { Button } from "@/components/ui/button";
import { type OrderItemRow } from "./types";

export function OrderLines({ items }: { items: OrderItemRow[] }) {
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

export function DeliveryAddress({ address }: { address: ShippingAddress }) {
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

export function Step({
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

export function ErrorState({ message }: { message: string }) {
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
