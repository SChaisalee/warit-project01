import { type ShippingAddress } from "@/lib/shipping";

export type OrderRow = {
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

export type OrderItemRow = {
  course_id: number;
  course_title: string;
  price: number;
  book_title: string | null;
  book_price: number;
  book_qty: number;
  // Only the book, for a course bought in an earlier order (price is 0).
  book_only?: boolean;
};
