"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, PackageOpen, PackageCheck, Truck } from "lucide-react";
import {
  DELIVERY_STEPS,
  FLASH_TRACKING_URL,
  deliveryStepIndex,
  type ShippingStatus,
} from "@/lib/shipping-status";

const ICONS = [PackageOpen, Truck, PackageCheck];

// The student's view of a book delivery: จัดของ → จัดส่ง → สำเร็จ, plus the
// Flash tracking number (copy + link to Flash's tracking page) once shipped.
export function DeliveryProgress({
  status,
  trackingNumber,
}: {
  status: string | null;
  trackingNumber: string | null;
}) {
  const [copied, setCopied] = useState(false);
  const s = status as ShippingStatus | null;
  const current = deliveryStepIndex(s);
  const cancelled = s === "cancelled";

  const copy = async () => {
    if (!trackingNumber) return;
    try {
      await navigator.clipboard.writeText(trackingNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  if (cancelled) {
    return <p className="rounded-xl bg-slate-100 px-3 py-2 text-sm text-slate-700">การจัดส่งหนังสือถูกยกเลิก โปรดติดต่อทีมงานหากมีข้อสงสัย</p>;
  }
  if (s === "returned") {
    return (
      <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
        พัสดุถูกตีกลับ ทีมงานกำลังตรวจสอบที่อยู่และจะจัดส่งให้ใหม่ หากที่อยู่เปลี่ยน โปรดติดต่อทีมงาน
      </p>
    );
  }

  return (
    <div>
      <ol className="grid grid-cols-3 gap-1" aria-label="สถานะการจัดส่งหนังสือ">
        {DELIVERY_STEPS.map((step, i) => {
          const Icon = ICONS[i];
          // Steps before the current one are ticked; the current one keeps its
          // icon (still in progress) — except "สำเร็จ", which is the end.
          const done = current > i + 1 || current === DELIVERY_STEPS.length;
          const active = current === i + 1;
          const reached = current >= i + 1;
          return (
            <li key={step.status} className="relative flex flex-col items-center text-center" aria-current={active ? "step" : undefined}>
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 ${reached ? "bg-brand-600" : "bg-slate-200"}`}
                />
              )}
              <span
                className={`relative flex h-8 w-8 items-center justify-center rounded-full ${
                  reached ? "bg-brand-700 text-white" : "border border-slate-200 bg-white text-slate-400"
                }`}
              >
                {done ? <Check className="h-4 w-4" strokeWidth={3} /> : <Icon className="h-4 w-4" />}
              </span>
              <span className={`mt-1.5 text-xs ${reached ? "font-semibold text-brand-800" : "text-slate-500"}`}>{step.label}</span>
            </li>
          );
        })}
      </ol>
      {current === 0 && <p className="mt-3 text-center text-xs text-slate-500">ได้รับคำสั่งซื้อแล้ว กำลังเตรียมจัดของ</p>}
      {trackingNumber && current >= 2 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/80 px-3 py-2 text-sm">
          <span className="text-slate-600">
            เลขพัสดุ Flash <span className="font-mono font-semibold text-slate-900">{trackingNumber}</span>
          </span>
          <span className="flex gap-1">
            <button
              type="button"
              onClick={copy}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-brand-700 hover:bg-brand-50"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "คัดลอกแล้ว" : "คัดลอก"}
            </button>
            <a
              href={FLASH_TRACKING_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-brand-700 hover:bg-brand-50"
            >
              เช็คที่ Flash
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </span>
        </div>
      )}
    </div>
  );
}
