"use client";

import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  PackageCheck,
  PackageOpen,
  Save,
  Truck,
  Upload,
  X,
  Undo2,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { type ShippingStatus } from "@/lib/shipping-status";
import { MATCH_STATUS_LABEL, orderRef, type MatchStatus } from "@/lib/flash";
import { type ImportPreview } from "./types";

// ---------------------------------------------------------------------------
export function StepPanel({
  status,
  selectedCount,
  total,
  packedWithTracking,
  busy,
  onStartPacking,
  onExportFlash,
  onPickFile,
  onShipSelected,
  onShipAll,
  onDeliverSelected,
  onReturnSelected,
  onResend,
}: {
  status: ShippingStatus | "";
  selectedCount: number;
  total: number;
  packedWithTracking: number;
  busy: string | null;
  onStartPacking: () => void;
  onExportFlash: (mode: "selected" | "all") => void;
  onPickFile: () => void;
  onShipSelected: () => void;
  onShipAll: () => void;
  onDeliverSelected: () => void;
  onReturnSelected: () => void;
  onResend: () => void;
}) {
  const spin = (key: string, Icon: React.ComponentType<{ className?: string }>) =>
    busy === key ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Icon className="mr-1.5 h-4 w-4" />;
  const primary = "h-10 bg-brand-700 text-white hover:bg-brand-800";
  const outline = "h-10 border-brand-200 text-brand-700 hover:bg-brand-50";

  if (status === "pending") {
    return (
      <div className="mb-4"><Panel icon={PackageOpen} title="รอจัดของ" text="เลือกคำสั่งซื้อที่จะเริ่มแพ็กหนังสือ แล้วกด “เริ่มจัดของ” — รายการจะย้ายไปขั้น “จัดของ”">
        <Button onClick={onStartPacking} disabled={selectedCount === 0 || busy !== null} className={primary}>
          {spin("status-packing", PackageOpen)}
          เริ่มจัดของ ({selectedCount})
        </Button>
      </Panel></div>
    );
  }
  if (status === "packing") {
    return (
      <div className="mb-4 grid gap-3 lg:grid-cols-3">
        <Panel icon={FileSpreadsheet} step={1} title="ส่งไฟล์ให้ Flash" text="ดาวน์โหลดไฟล์ .xlsx ตามแบบฟอร์ม Flash แล้วนำเข้าในระบบ Flash (สร้างพัสดุเป็นชุด)">
          <Button variant="outline" onClick={() => onExportFlash("selected")} disabled={selectedCount === 0 || busy !== null} className={outline}>
            {spin("flash-selected", Download)}
            ที่เลือก ({selectedCount})
          </Button>
          <Button onClick={() => onExportFlash("all")} disabled={total === 0 || busy !== null} className={primary}>
            {spin("flash-all", Download)}
            ทั้งหมด ({total})
          </Button>
        </Panel>
        <Panel icon={Upload} step={2} title="รับเลขพัสดุจาก Flash" text="อัปโหลดไฟล์ผลลัพธ์ที่ Flash ให้กลับมา (.xlsx หรือ .csv) ระบบจะจับคู่เลขพัสดุกับคำสั่งซื้อให้ตรวจก่อนบันทึก">
          <Button onClick={onPickFile} disabled={busy !== null} className={primary}>
            {spin("import", Upload)}
            อัปโหลดไฟล์ผลลัพธ์
          </Button>
        </Panel>
        <Panel icon={Truck} step={3} title="ยืนยันจัดส่ง" text="ส่งพัสดุให้ Flash แล้ว กดยืนยัน — นักเรียนจะเห็นสถานะ “จัดส่ง” พร้อมเลขพัสดุ">
          <Button variant="outline" onClick={onShipSelected} disabled={selectedCount === 0 || busy !== null} className={outline}>
            {spin("status-shipping", Truck)}
            ที่เลือก ({selectedCount})
          </Button>
          <Button onClick={onShipAll} disabled={packedWithTracking === 0 || busy !== null} className={primary}>
            {spin("status-shipping", Truck)}
            ทุกรายการที่มีเลขพัสดุ ({packedWithTracking})
          </Button>
        </Panel>
      </div>
    );
  }
  if (status === "shipping") {
    return (
      <div className="mb-4"><Panel
        icon={PackageCheck}
        title="กำลังจัดส่ง"
        text="เมื่อนักเรียนได้รับหนังสือและถ่ายรูปยืนยันในเว็บ สถานะจะเปลี่ยนเป็น “สำเร็จ” เอง · ถ้า Flash ส่งไม่สำเร็จ เลือกรายการแล้วกด “ตีกลับ”"
      >
        <Button variant="outline" onClick={onReturnSelected} disabled={selectedCount === 0 || busy !== null} className="h-10 border-red-200 text-red-700 hover:bg-red-50">
          {spin("status-returned", Undo2)}
          ตีกลับ ({selectedCount})
        </Button>
        <Button variant="outline" onClick={onDeliverSelected} disabled={selectedCount === 0 || busy !== null} className={outline}>
          {spin("status-delivered", CheckCircle2)}
          สำเร็จโดยไม่มีรูป ({selectedCount})
        </Button>
      </Panel></div>
    );
  }
  if (status === "returned") {
    return (
      <div className="mb-4"><Panel
        icon={Undo2}
        title="พัสดุตีกลับ"
        text="แก้ที่อยู่ในรายการก่อนถ้าที่อยู่ผิด แล้วกด “ส่งใหม่” — รายการจะกลับไปขั้น “จัดของ” เพื่อส่งไฟล์ให้ Flash และรับเลขพัสดุใหม่ (เลขเดิมเก็บไว้ในประวัติ)"
      >
        <Button onClick={onResend} disabled={selectedCount === 0 || busy !== null} className={primary}>
          {spin("resend", RotateCcw)}
          ส่งใหม่ ({selectedCount})
        </Button>
      </Panel></div>
    );
  }
  return null;
}

export function Panel({
  icon: Icon,
  step,
  title,
  text,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  step?: number;
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col rounded-2xl border border-white/80 bg-white/80 p-4 shadow-sm backdrop-blur-md">
      <h2 className="flex items-center gap-2 font-semibold text-slate-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-brand-700">
          <Icon className="h-4 w-4" />
        </span>
        {step ? `${step}. ` : ""}
        {title}
      </h2>
      <p className="mt-1.5 flex-1 text-sm text-slate-600">{text}</p>
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

// ---------------------------------------------------------------------------
export const MATCH_STYLE: Record<MatchStatus, string> = {
  ready: "bg-emerald-50 text-emerald-800 border-emerald-200",
  same: "bg-slate-100 text-slate-600 border-slate-200",
  conflict: "bg-amber-50 text-amber-800 border-amber-200",
  not_found: "bg-red-50 text-red-700 border-red-200",
  ambiguous: "bg-amber-50 text-amber-800 border-amber-200",
  invalid_tracking: "bg-red-50 text-red-700 border-red-200",
  cancelled: "bg-slate-100 text-slate-600 border-slate-200",
  old_number: "bg-slate-100 text-slate-600 border-slate-200",
  duplicate: "bg-amber-50 text-amber-800 border-amber-200",
};

export function ImportPreviewPanel({
  preview,
  saving,
  onSave,
  onClose,
}: {
  preview: ImportPreview;
  saving: boolean;
  onSave: () => void;
  onClose: () => void;
}) {
  const ready = preview.summary.ready ?? 0;
  const problems = preview.results.filter((r) => !["ready", "same", "cancelled", "old_number"].includes(r.status)).length;
  return (
    <section aria-label="ตรวจเลขพัสดุก่อนบันทึก" className="mb-4 overflow-hidden rounded-2xl border border-brand-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
        <div>
          <h2 className="font-semibold text-slate-900">ตรวจเลขพัสดุก่อนบันทึก</h2>
          <p className="text-sm text-slate-600">
            {preview.fileName} · พร้อมบันทึก <strong className="text-emerald-700">{ready}</strong> รายการ
            {problems > 0 && (
              <>
                {" "}· ต้องตรวจ <strong className="text-amber-700">{problems}</strong> รายการ
              </>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving} className="h-10 border-slate-200 text-slate-700">
            <X className="mr-1 h-4 w-4" />
            ยกเลิก
          </Button>
          <Button onClick={onSave} disabled={ready === 0 || saving} className="h-10 bg-brand-700 text-white hover:bg-brand-800">
            {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
            บันทึกเลขพัสดุ ({ready})
          </Button>
        </div>
      </div>
      <div className="max-h-96 overflow-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="sticky top-0 bg-brand-50 text-left text-slate-700">
            <tr>
              <th className="px-4 py-2 font-semibold">แถว</th>
              <th className="px-3 py-2 font-semibold">ชื่อผู้รับ</th>
              <th className="px-3 py-2 font-semibold">เลขพัสดุ</th>
              <th className="px-3 py-2 font-semibold">คำสั่งซื้อ</th>
              <th className="px-3 py-2 font-semibold">ผล</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {preview.results.map((r) => (
              <tr key={r.line}>
                <td className="px-4 py-2 tabular-nums text-slate-500">{r.line}</td>
                <td className="px-3 py-2 text-slate-800">{r.name || "—"}</td>
                <td className="px-3 py-2 font-mono text-xs text-slate-800">{r.tracking ?? (r.rawTracking || "—")}</td>
                <td className="px-3 py-2 font-mono text-xs text-slate-600">
                  {r.orderId ? orderRef(r.orderId) : "—"}
                  {r.matchedBy === "name_phone" && <span className="ml-1 font-sans text-slate-400">(ชื่อ+เบอร์)</span>}
                </td>
                <td className="px-3 py-2">
                  <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${MATCH_STYLE[r.status]}`}>
                    {MATCH_STATUS_LABEL[r.status]}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
