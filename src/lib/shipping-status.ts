// Delivery statuses for book orders. Client-safe (no server imports), so both
// admin pages and API routes can share the labels.
//
// pending "รอจัดของ" → packing "จัดของ" → shipping "จัดส่ง" (needs a tracking
// number) → delivered "สำเร็จ" (the student confirms with a photo).
// returned "ตีกลับ": the carrier could not deliver → re-send (back to packing)
// or cancel. cancelled is kept for exceptions.
export const SHIPPING_STATUSES = ["pending", "packing", "shipping", "delivered", "returned", "cancelled"] as const;
export type ShippingStatus = (typeof SHIPPING_STATUSES)[number];

export const SHIPPING_STATUS_LABEL: Record<ShippingStatus, string> = {
  pending: "รอจัดของ",
  packing: "จัดของ",
  shipping: "จัดส่ง",
  delivered: "สำเร็จ",
  returned: "ตีกลับ",
  cancelled: "ยกเลิกการจัดส่ง",
};

export const SHIPPING_STATUS_STYLE: Record<ShippingStatus, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  packing: "bg-violet-50 text-violet-800 border-violet-200",
  shipping: "bg-sky-50 text-sky-800 border-sky-200",
  delivered: "bg-emerald-50 text-emerald-800 border-emerald-200",
  returned: "bg-red-50 text-red-700 border-red-200",
  cancelled: "bg-slate-100 text-slate-700 border-slate-200",
};

// The three steps students see (pending shows as step 0 of 3).
export const DELIVERY_STEPS: { status: ShippingStatus; label: string }[] = [
  { status: "packing", label: "จัดของ" },
  { status: "shipping", label: "จัดส่ง" },
  { status: "delivered", label: "สำเร็จ" },
];

export function deliveryStepIndex(status: ShippingStatus | null): number {
  if (status === "delivered") return 3;
  if (status === "shipping") return 2;
  if (status === "packing") return 1;
  return 0;
}

// Flash Express's public tracking page. The student pastes the number there
// (we show a copy button next to it).
export const FLASH_TRACKING_URL = "https://www.flashexpress.co.th/fle/tracking";
