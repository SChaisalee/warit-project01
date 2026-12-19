import Link from "next/link";
import { Info } from "lucide-react";
import { PREORDER_TEXT } from "@/lib/preorder";

// Short refund terms shown right before every payment step (required to be
// visible before checkout, not only behind a link). Full text: /terms#refund.
export function RefundNote({
  withBook = false,
  preorder = false,
  bookOnly = false,
  className = "",
}: {
  withBook?: boolean;
  preorder?: boolean;
  // Only a book is being bought (the course was paid for earlier).
  bookOnly?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600 ${className}`}>
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
      <p>
        <span className="font-semibold text-slate-700">นโยบายการคืนเงิน:</span>{" "}
        {!bookOnly && (
          <>
            คอร์ส: ขอยกเลิกเป็นลายลักษณ์อักษรได้{preorder ? "ก่อนวันเปิดสอน" : "ก่อนเข้าเรียนครั้งแรก"}{" "}
            โดยการคืนเงินขึ้นอยู่กับการพิจารณาของเรา · หลังจากนั้นไม่รับคืนเงินทุกกรณี
            ยกเว้นระบบขัดข้องจนเข้าเรียนไม่ได้ (แจ้งภายใน 7 วัน)
          </>
        )}
        {(withBook || bookOnly) && (
          <>
            {bookOnly ? "" : " · "}หนังสือ: ยกเลิกได้ก่อนจัดส่ง{preorder ? ` ${PREORDER_TEXT.deadline}` : ""} หรือคืนภายใน 7 วันหลังได้รับ
            หากสภาพเดิม (ผู้ซื้อจ่ายค่าส่งคืน) · ชำรุดหรือสูญหาย แจ้งภายใน 7 วัน เราส่งเล่มใหม่ให้
          </>
        )}{" "}
        <Link href="/terms#refund" target="_blank" className="font-medium text-brand-700 underline-offset-2 hover:underline">
          อ่านเงื่อนไขทั้งหมด
        </Link>
      </p>
    </div>
  );
}
