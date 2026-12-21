import { type ShippingAddress } from "@/lib/shipping";
import { type ShippingStatus } from "@/lib/shipping-status";
import { type MatchResult, type MatchStatus } from "@/lib/flash";

export type Row = {
  id: string;
  user_id: string;
  created_at: string;
  total_amount: number;
  shipping_address: ShippingAddress;
  shipping_status: ShippingStatus | null;
  shipping_updated_at: string | null;
  tracking_number: string | null;
  previous_tracking_numbers: string[];
  delivery_photo_path: string | null;
  delivery_confirmed_at: string | null;
  address_edited_at: string | null;
  order_items: { course_id: number; course_title: string; book_title: string | null; book_qty: number }[];
  customer: { full_name: string | null; email: string | null } | null;
  history: { from_status: string | null; to_status: ShippingStatus; note: string | null; created_at: string }[];
};

export type ListResponse = {
  rows: Row[];
  total: number;
  counts: Record<ShippingStatus, number>;
  packedWithTracking: number;
};

export type ImportPreview = { results: MatchResult[]; summary: Partial<Record<MatchStatus, number>>; fileName: string };

export type Tone = "success" | "error";
