import type { Metadata } from "next";
import { FAQ } from "@/components/sections/FAQ";

export const metadata: Metadata = {
  title: "คำถามที่พบบ่อย | Warit Biology",
  description: "คำถามเรื่องการซื้อคอร์ส การชำระเงิน และการเรียนกับ Warit Biology",
};

export default function FaqPage() {
  return <FAQ />;
}
