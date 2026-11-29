// Delivery statuses for book orders. Client-safe (no server imports), so both
// admin pages and API routes can share the labels.
export const SHIPPING_STATUSES = ["pending", "shipping", "delivered", "cancelled"] as const;
export type ShippingStatus = (typeof SHIPPING_STATUSES)[number];

export const SHIPPING_STATUS_LABEL: Record<ShippingStatus, string> = {
  pending: "รอจัดส่ง",
  shipping: "กำลังจัดส่ง",
  delivered: "จัดส่งแล้ว",
  cancelled: "ยกเลิกการจัดส่ง",
};

export const SHIPPING_STATUS_STYLE: Record<ShippingStatus, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  shipping: "bg-sky-50 text-sky-800 border-sky-200",
  delivered: "bg-emerald-50 text-emerald-800 border-emerald-200",
  cancelled: "bg-slate-100 text-slate-700 border-slate-200",
};
