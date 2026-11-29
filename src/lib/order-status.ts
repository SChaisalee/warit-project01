// Client-safe labels for order payment states and the admin order filters.

export const ORDER_FILTERS = ["all", "pending", "paid", "expired", "failed", "books", "to_ship", "shipped"] as const;
export type OrderFilter = (typeof ORDER_FILTERS)[number];

export const ORDER_FILTER_LABEL: Record<OrderFilter, string> = {
  all: "ทั้งหมด",
  pending: "รอชำระเงิน",
  paid: "ชำระแล้ว",
  expired: "หมดอายุ",
  failed: "ไม่สำเร็จ",
  books: "มีหนังสือ",
  to_ship: "รอจัดส่ง",
  shipped: "จัดส่งแล้ว / กำลังส่ง",
};

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: "รอชำระเงิน",
  paid: "ชำระแล้ว",
  expired: "หมดอายุ",
  failed: "ไม่สำเร็จ",
  cancelled: "ยกเลิก",
};

export const ORDER_STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  paid: "bg-emerald-50 text-emerald-800 border-emerald-200",
  expired: "bg-slate-100 text-slate-600 border-slate-200",
  failed: "bg-red-50 text-red-700 border-red-200",
  cancelled: "bg-slate-100 text-slate-600 border-slate-200",
};
