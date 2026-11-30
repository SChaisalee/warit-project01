import Link from "next/link";
import { Info } from "lucide-react";

// Short refund terms shown right before every payment step (required to be
// visible before checkout, not only behind a link). Full text: /terms#refund.
export function RefundNote({
  withBook = false,
  preorder = false,
  className = "",
}: {
  withBook?: boolean;
  preorder?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600 ${className}`}>
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
      <p>
        <span className="font-semibold text-slate-700">นโยบายการคืนเงิน:</span>{" "}
        {preorder ? (
          <>
            สินค้าพรีออเดอร์ยกเลิกและรับเงินคืนเต็มจำนวนได้ก่อนวันเปิดให้เรียน{withBook ? " (หนังสือ: ก่อนจัดส่ง)" : ""} ·
            หลังเปิดให้เรียนแล้ว คอร์สออนไลน์ไม่รับคืนเงิน ยกเว้นระบบขัดข้องจนเข้าเรียนไม่ได้ (แจ้งภายใน 7 วัน)
          </>
        ) : (
          <>คอร์สออนไลน์เข้าเรียนได้ทันทีหลังชำระ จึงไม่รับคืนเงิน ยกเว้นระบบขัดข้องจนเข้าเรียนไม่ได้ (แจ้งภายใน 7 วัน)</>
        )}
        {withBook && (
          <>
            {preorder ? "" : " · หนังสือยกเลิกและคืนเงินค่าหนังสือได้ก่อนจัดส่ง"} · หากหนังสือชำรุดหรือสูญหาย แจ้งภายใน 7 วันหลังได้รับ
            พร้อมรูป เราส่งเล่มใหม่ให้
          </>
        )}{" "}
        <Link href="/terms#refund" target="_blank" className="font-medium text-brand-700 underline-offset-2 hover:underline">
          อ่านเงื่อนไขทั้งหมด
        </Link>
      </p>
    </div>
  );
}
