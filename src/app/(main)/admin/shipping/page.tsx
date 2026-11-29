"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Loader2,
  MapPin,
  PackageCheck,
  PackageOpen,
  Phone,
  Save,
  Truck,
  Upload,
  X,
  Undo2,
  RotateCcw,
  Pencil,
  ImageIcon,
} from "lucide-react";
import { ShippingForm } from "@/components/checkout/ShippingForm";
import { EMPTY_SHIPPING, type ShippingField } from "@/lib/shipping";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AdminPageHeader,
  EmptyState,
  ErrorState,
  formatThaiDate,
  Pagination,
  TableSkeleton,
  Toast,
} from "@/components/admin/AdminParts";
import { adminFetch, adminJson, downloadCsv } from "@/lib/admin-fetch";
import { formatAddress, type ShippingAddress } from "@/lib/shipping";
import {
  SHIPPING_STATUSES,
  SHIPPING_STATUS_LABEL,
  SHIPPING_STATUS_STYLE,
  type ShippingStatus,
} from "@/lib/shipping-status";
import { MATCH_STATUS_LABEL, orderRef, type MatchResult, type MatchStatus } from "@/lib/flash";

type Row = {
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
type ListResponse = {
  rows: Row[];
  total: number;
  counts: Record<ShippingStatus, number>;
  packedWithTracking: number;
};
type ImportPreview = { results: MatchResult[]; summary: Partial<Record<MatchStatus, number>>; fileName: string };
type Tone = "success" | "error";

const TABS: (ShippingStatus | "")[] = ["pending", "packing", "shipping", "delivered", "returned", "cancelled", ""];

export default function AdminShippingPage() {
  const [status, setStatus] = useState<ShippingStatus | "">("pending");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState<ListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: Tone } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const notify = (message: string, tone: Tone = "success") => setToast({ message, tone });
  const refresh = () => setReload((r) => r + 1);

  const qs = useCallback(
    (extra: Record<string, string> = {}) =>
      new URLSearchParams({ ...(status ? { status } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}), ...extra }).toString(),
    [status, from, to]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    adminJson<ListResponse>(`/api/admin/shipping?${qs({ page: String(page), pageSize: String(pageSize) })}`)
      .then((d) => active && setData(d))
      .catch(() => active && setError("โหลดรายการจัดส่งไม่สำเร็จ"))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [qs, page, pageSize, reload]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const rows = data?.rows ?? [];
  const counts = data?.counts;
  const selectedIds = [...selected];
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id));

  const switchTab = (t: ShippingStatus | "") => {
    setStatus(t);
    setPage(1);
    setSelected(new Set());
    setPreview(null);
  };

  const toggleAll = () =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (allOnPage) rows.forEach((r) => next.delete(r.id));
      else rows.forEach((r) => next.add(r.id));
      return next;
    });

  // ---- actions --------------------------------------------------------------
  const bulkStatus = async (to: ShippingStatus, body: { ids?: string[]; scope?: string }) => {
    setBusy(`status-${to}`);
    try {
      const res = await adminJson<{ ok: number; failed: { order_id: string; reason: string }[]; label: string }>(
        "/api/admin/shipping/bulk-status",
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: to, ...body }) }
      );
      const msg = `เปลี่ยนเป็น “${res.label}” ${res.ok} รายการ`;
      if (res.failed.length) {
        const why = [...new Set(res.failed.map((f) => f.reason))].join(", ");
        notify(`${msg} · ไม่สำเร็จ ${res.failed.length} รายการ (${why})`, res.ok ? "success" : "error");
      } else notify(msg);
      setSelected(new Set());
      refresh();
    } catch (e) {
      notify((e as Error).message || "บันทึกไม่สำเร็จ", "error");
    } finally {
      setBusy(null);
    }
  };

  const resend = async () => {
    setBusy("resend");
    try {
      const res = await adminJson<{ ok: number; failed: { reason: string }[] }>("/api/admin/shipping/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds }),
      });
      notify(
        res.failed.length
          ? `ส่งใหม่ ${res.ok} รายการ · ไม่สำเร็จ ${res.failed.length}`
          : `ย้ายกลับไป “จัดของ” ${res.ok} รายการ — ส่งไฟล์ให้ Flash ใหม่เพื่อรับเลขพัสดุใหม่`,
        res.ok ? "success" : "error"
      );
      setSelected(new Set());
      refresh();
    } catch (e) {
      notify((e as Error).message || "บันทึกไม่สำเร็จ", "error");
    } finally {
      setBusy(null);
    }
  };

  const exportFlash = async (mode: "selected" | "all") => {
    setBusy(`flash-${mode}`);
    try {
      const params: Record<string, string> = mode === "selected" ? { ids: selectedIds.join(",") } : {};
      await downloadCsv(`/api/admin/shipping/flash-export?${qs(params)}`);
      notify("ดาวน์โหลดไฟล์ Flash (.xlsx) แล้ว");
    } catch {
      notify("ส่งออกไม่สำเร็จ กรุณาลองใหม่", "error");
    } finally {
      setBusy(null);
    }
  };

  const exportCsv = async () => {
    setBusy("csv");
    try {
      await downloadCsv(`/api/admin/shipping/export?${qs(selected.size ? { ids: selectedIds.join(",") } : {})}`);
      notify("ดาวน์โหลดไฟล์ CSV แล้ว");
    } catch {
      notify("ส่งออกไม่สำเร็จ กรุณาลองใหม่", "error");
    } finally {
      setBusy(null);
    }
  };

  const uploadResult = async (file: File) => {
    setBusy("import");
    setPreview(null);
    try {
      const form = new FormData();
      form.set("file", file);
      const res = await adminFetch("/api/admin/shipping/flash-import", { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message || "อ่านไฟล์ไม่สำเร็จ");
      setPreview(body as ImportPreview);
    } catch (e) {
      notify((e as Error).message, "error");
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const saveTracking = async () => {
    if (!preview) return;
    const items = preview.results
      .filter((r) => r.status === "ready" && r.orderId && r.tracking)
      .map((r) => ({ order_id: r.orderId!, tracking: r.tracking! }));
    if (items.length === 0) return;
    setBusy("save-tracking");
    try {
      const res = await adminJson<{ saved: number; failed: number }>("/api/admin/shipping/tracking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      notify(
        res.failed ? `บันทึกเลขพัสดุ ${res.saved} รายการ · ไม่สำเร็จ ${res.failed}` : `บันทึกเลขพัสดุ ${res.saved} รายการแล้ว`,
        res.failed && !res.saved ? "error" : "success"
      );
      setPreview(null);
      refresh();
    } catch (e) {
      notify((e as Error).message || "บันทึกไม่สำเร็จ", "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <AdminPageHeader
        title="การจัดส่งหนังสือ"
        description="รอจัดของ → จัดของ (ส่งไฟล์ให้ Flash แล้วรับเลขพัสดุกลับ) → จัดส่ง → สำเร็จ"
        actions={
          <Button
            variant="outline"
            onClick={exportCsv}
            disabled={busy !== null || (data?.total ?? 0) === 0}
            className="h-10 border-brand-200 text-brand-700 hover:bg-brand-50"
          >
            {busy === "csv" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />}
            CSV ที่อยู่{selected.size ? ` (${selected.size})` : ""}
          </Button>
        }
      />

      {/* Step tabs */}
      <div role="tablist" aria-label="ขั้นตอนการจัดส่ง" className="mb-4 flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <button
            key={t || "all"}
            type="button"
            role="tab"
            aria-selected={status === t}
            onClick={() => switchTab(t)}
            className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors ${
              status === t ? "bg-brand-700 text-white" : "bg-white/80 text-brand-800 hover:bg-white"
            }`}
          >
            {t ? SHIPPING_STATUS_LABEL[t] : "ทั้งหมด"}
            {t && counts && (
              <span
                className={`min-w-6 rounded-full px-1.5 text-xs tabular-nums ${
                  status === t ? "bg-white/20" : "bg-brand-50 text-brand-700"
                }`}
              >
                {counts[t]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* What to do in this step */}
      <StepPanel
        status={status}
        selectedCount={selected.size}
        total={data?.total ?? 0}
        packedWithTracking={data?.packedWithTracking ?? 0}
        busy={busy}
        onStartPacking={() => bulkStatus("packing", { ids: selectedIds })}
        onExportFlash={exportFlash}
        onPickFile={() => fileRef.current?.click()}
        onShipSelected={() => bulkStatus("shipping", { ids: selectedIds })}
        onShipAll={() => bulkStatus("shipping", { scope: "packing_with_tracking" })}
        onDeliverSelected={() => bulkStatus("delivered", { ids: selectedIds })}
        onReturnSelected={() => bulkStatus("returned", { ids: selectedIds })}
        onResend={resend}
      />
      <input
        ref={fileRef}
        type="file"
        accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
        className="sr-only"
        aria-label="ไฟล์ผลลัพธ์จาก Flash"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void uploadResult(f);
        }}
      />

      {preview && (
        <ImportPreviewPanel
          preview={preview}
          saving={busy === "save-tracking"}
          onSave={saveTracking}
          onClose={() => setPreview(null)}
        />
      )}

      {/* Date filter */}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="text-sm text-slate-700">
          <span className="mb-1 block">สั่งซื้อตั้งแต่วันที่</span>
          <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="h-10 bg-white" />
        </label>
        <label className="text-sm text-slate-700">
          <span className="mb-1 block">ถึงวันที่</span>
          <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="h-10 bg-white" />
        </label>
      </div>

      <div className="overflow-hidden rounded-3xl border border-white/80 bg-white/80 shadow-sm backdrop-blur-md">
        {error ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : loading && !data ? (
          <TableSkeleton rows={4} cols={4} />
        ) : rows.length === 0 ? (
          <EmptyState
            title={status ? `ไม่มีคำสั่งซื้อในขั้น “${SHIPPING_STATUS_LABEL[status]}”` : "ไม่มีคำสั่งซื้อที่ต้องจัดส่ง"}
            hint="คำสั่งซื้อที่ชำระเงินแล้วและมีหนังสือจะแสดงที่นี่"
          />
        ) : (
          <>
            <label className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-sm text-slate-700 sm:px-5">
              <input type="checkbox" checked={allOnPage} onChange={toggleAll} className="h-4 w-4 accent-brand-700" />
              เลือกทั้งหมดในหน้านี้
              {selected.size > 0 && <span className="text-brand-700">· เลือกแล้ว {selected.size}</span>}
            </label>
            <ul className={`divide-y divide-slate-100 ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
              {rows.map((row) => (
                <ShippingRow
                  key={row.id}
                  row={row}
                  checked={selected.has(row.id)}
                  onCheck={() =>
                    setSelected((cur) => {
                      const next = new Set(cur);
                      if (next.has(row.id)) next.delete(row.id);
                      else next.add(row.id);
                      return next;
                    })
                  }
                  onDone={(message, ok) => {
                    notify(message, ok ? "success" : "error");
                    if (ok) refresh();
                  }}
                />
              ))}
            </ul>
          </>
        )}
        {data && !error && data.total > 0 && (
          <Pagination
            page={page}
            pageSize={pageSize}
            total={data.total}
            onPage={setPage}
            onPageSize={(n) => {
              setPageSize(n);
              setPage(1);
            }}
          />
        )}
      </div>
      <Toast message={toast?.message ?? null} tone={toast?.tone} />
    </div>
  );
}

// ---------------------------------------------------------------------------
function StepPanel({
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

function Panel({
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
const MATCH_STYLE: Record<MatchStatus, string> = {
  ready: "bg-emerald-50 text-emerald-800 border-emerald-200",
  same: "bg-slate-100 text-slate-600 border-slate-200",
  conflict: "bg-amber-50 text-amber-800 border-amber-200",
  not_found: "bg-red-50 text-red-700 border-red-200",
  ambiguous: "bg-amber-50 text-amber-800 border-amber-200",
  invalid_tracking: "bg-red-50 text-red-700 border-red-200",
  duplicate: "bg-amber-50 text-amber-800 border-amber-200",
};

function ImportPreviewPanel({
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
  const problems = preview.results.filter((r) => r.status !== "ready" && r.status !== "same").length;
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

// ---------------------------------------------------------------------------
function ShippingRow({
  row,
  checked,
  onCheck,
  onDone,
}: {
  row: Row;
  checked: boolean;
  onCheck: () => void;
  onDone: (message: string, ok: boolean) => void;
}) {
  const [next, setNext] = useState<ShippingStatus>(row.shipping_status ?? "pending");
  const [note, setNote] = useState("");
  const [tracking, setTracking] = useState(row.tracking_number ?? "");
  const [saving, setSaving] = useState<"status" | "tracking" | "address" | "photo" | null>(null);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ShippingAddress>({ ...EMPTY_SHIPPING, ...row.shipping_address });
  const [draftErrors, setDraftErrors] = useState<Partial<Record<ShippingField, string>>>({});
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const canEditAddress = ["pending", "packing", "returned"].includes(row.shipping_status ?? "");
  const a = row.shipping_address;

  const saveAddress = async () => {
    setSaving("address");
    setDraftErrors({});
    try {
      const res = await adminJson<{ changed: string[]; trackingCleared: string | null }>(
        `/api/admin/shipping/${row.id}/address`,
        { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address: draft }) }
      );
      setEditing(false);
      onDone(
        res.changed.length === 0
          ? "ที่อยู่ไม่ได้เปลี่ยน"
          : res.trackingCleared
            ? `แก้ที่อยู่แล้ว · ลบเลขพัสดุเดิม ${res.trackingCleared} — อย่าลืมยกเลิกพัสดุเดิมใน Flash`
            : "แก้ที่อยู่แล้ว",
        true
      );
    } catch (e) {
      const fields = (e as Error & { fields?: Partial<Record<ShippingField, string>> }).fields;
      if (fields) setDraftErrors(fields);
      onDone((e as Error).message || "บันทึกไม่สำเร็จ", false);
    } finally {
      setSaving(null);
    }
  };

  const showPhoto = async () => {
    if (photoUrl) {
      setPhotoUrl(null);
      return;
    }
    setSaving("photo");
    try {
      const res = await adminJson<{ url: string }>(`/api/admin/shipping/${row.id}/photo`);
      setPhotoUrl(res.url);
    } catch (e) {
      onDone((e as Error).message || "เปิดรูปไม่สำเร็จ", false);
    } finally {
      setSaving(null);
    }
  };
  const books = row.order_items.filter((i) => i.book_qty > 0);
  const changed = next !== row.shipping_status;
  const canEditTracking = row.shipping_status === "pending" || row.shipping_status === "packing";
  const trackingChanged = tracking.trim().toUpperCase() !== (row.tracking_number ?? "");

  const saveStatus = async () => {
    setSaving("status");
    try {
      await adminJson(`/api/admin/shipping/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next, note }),
      });
      setNote("");
      onDone(`อัปเดตเป็น “${SHIPPING_STATUS_LABEL[next]}” แล้ว`, true);
    } catch (e) {
      onDone((e as Error).message || "บันทึกไม่สำเร็จ", false);
    } finally {
      setSaving(null);
    }
  };

  const saveTracking = async () => {
    setSaving("tracking");
    try {
      const res = await adminJson<{ results: { ok: boolean; error?: string }[] }>("/api/admin/shipping/tracking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: [{ order_id: row.id, tracking }], replace: true }),
      });
      const r = res.results[0];
      onDone(r?.ok ? "บันทึกเลขพัสดุแล้ว" : r?.error || "บันทึกไม่สำเร็จ", !!r?.ok);
    } catch (e) {
      onDone((e as Error).message || "บันทึกไม่สำเร็จ", false);
    } finally {
      setSaving(null);
    }
  };

  const copy = async () => {
    if (!row.tracking_number) return;
    try {
      await navigator.clipboard.writeText(row.tracking_number);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <li className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[auto_1fr_1fr_auto]">
      <input
        type="checkbox"
        checked={checked}
        onChange={onCheck}
        aria-label={`เลือกคำสั่งซื้อ ${orderRef(row.id)}`}
        className="mt-1 h-4 w-4 accent-brand-700"
      />
      <div className="min-w-0 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-slate-500">{orderRef(row.id)}</span>
          <span className="text-slate-600">{formatThaiDate(row.created_at, true)}</span>
          {row.shipping_status && (
            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${SHIPPING_STATUS_STYLE[row.shipping_status]}`}>
              {SHIPPING_STATUS_LABEL[row.shipping_status]}
            </span>
          )}
        </div>
        <p className="mt-2 font-semibold text-slate-900">{a.recipient_name}</p>
        <p className="flex items-center gap-1.5 text-slate-700">
          <Phone className="h-3.5 w-3.5 text-slate-400" />
          {a.phone}
        </p>
        <p className="flex items-start gap-1.5 text-slate-700">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          {formatAddress(a)}
        </p>
        {a.note && <p className="mt-1 text-xs text-slate-500">หมายเหตุ: {a.note}</p>}
        {row.address_edited_at && (
          <p className="mt-1 text-xs text-amber-700">แก้ที่อยู่โดยแอดมินเมื่อ {formatThaiDate(row.address_edited_at, true)}</p>
        )}
        {row.customer && (
          <p className="mt-1 text-xs text-slate-500">
            ผู้สั่งซื้อ:{" "}
            <Link href={`/admin/students/${row.user_id}`} className="text-brand-700 hover:underline">
              {row.customer.full_name || row.customer.email}
            </Link>
          </p>
        )}
        {canEditAddress && !editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="mt-2 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            แก้ที่อยู่
          </button>
        )}
      </div>
      <div className="text-sm">
        <ul className="space-y-1">
          {books.map((b) => (
            <li key={b.course_id} className="flex items-start gap-1.5 text-slate-800">
              <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <span>
                {b.book_title} × {b.book_qty}
                <span className="block text-xs text-slate-500">{b.course_title}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex items-center gap-2">
          <Truck className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          {row.tracking_number ? (
            <>
              <span className="font-mono text-sm font-semibold text-slate-900">Flash {row.tracking_number}</span>
              <button
                type="button"
                onClick={copy}
                aria-label="คัดลอกเลขพัสดุ"
                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </>
          ) : (
            <span className="text-slate-500">ยังไม่มีเลขพัสดุ</span>
          )}
        </div>
        {row.previous_tracking_numbers?.length > 0 && (
          <p className="mt-1 text-xs text-slate-500">เลขเดิม: {row.previous_tracking_numbers.join(", ")}</p>
        )}
        {row.delivery_photo_path ? (
          <div className="mt-2">
            <button
              type="button"
              onClick={showPhoto}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
            >
              {saving === "photo" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageIcon className="h-3.5 w-3.5" />}
              {photoUrl ? "ซ่อนรูป" : "ดูรูปยืนยันรับของ"}
              {row.delivery_confirmed_at && <span className="font-normal text-slate-500">· {formatThaiDate(row.delivery_confirmed_at, true)}</span>}
            </button>
            {photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoUrl} alt="รูปที่นักเรียนถ่ายยืนยันรับหนังสือ" className="mt-2 max-h-64 rounded-xl border border-slate-200 object-contain" />
            )}
          </div>
        ) : (
          row.shipping_status === "shipping" && <p className="mt-1 text-xs text-slate-500">รอนักเรียนถ่ายรูปยืนยันรับของ</p>
        )}
        {row.history.length > 0 && (
          <details className="mt-2 text-xs text-slate-600">
            <summary className="cursor-pointer text-brand-700">ประวัติสถานะ ({row.history.length})</summary>
            <ul className="mt-1 space-y-0.5">
              {row.history.map((h, i) => (
                <li key={i}>
                  {formatThaiDate(h.created_at, true)} · {SHIPPING_STATUS_LABEL[h.to_status]}
                  {h.note ? ` — ${h.note}` : ""}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      <div className="flex flex-col gap-2 lg:w-60">
        {canEditTracking && (
          <div className="flex gap-1.5">
            <Input
              value={tracking}
              onChange={(e) => setTracking(e.target.value)}
              placeholder="เลขพัสดุ (กรอกเอง)"
              maxLength={40}
              aria-label="เลขพัสดุ"
              className="h-10 bg-white font-mono"
            />
            <Button
              variant="outline"
              onClick={saveTracking}
              disabled={!tracking.trim() || !trackingChanged || saving !== null}
              aria-label="บันทึกเลขพัสดุ"
              className="h-10 shrink-0 border-brand-200 px-3 text-brand-700"
            >
              {saving === "tracking" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            </Button>
          </div>
        )}
        <label className="text-xs font-medium text-slate-600" htmlFor={`status-${row.id}`}>
          เปลี่ยนสถานะ
        </label>
        <select
          id={`status-${row.id}`}
          value={next}
          onChange={(e) => setNext(e.target.value as ShippingStatus)}
          className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-sm"
        >
          {SHIPPING_STATUSES.map((s) => (
            <option key={s} value={s} disabled={s === "shipping" && !row.tracking_number}>
              {SHIPPING_STATUS_LABEL[s]}
              {s === "shipping" && !row.tracking_number ? " (ต้องมีเลขพัสดุ)" : ""}
            </option>
          ))}
        </select>
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="หมายเหตุ (ถ้ามี)"
          maxLength={500}
          aria-label="หมายเหตุการเปลี่ยนสถานะ"
          className="h-10 bg-white"
        />
        <Button onClick={saveStatus} disabled={!changed || saving !== null} className="h-10 bg-brand-700 text-white hover:bg-brand-800">
          {saving === "status" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
          บันทึกสถานะ
        </Button>
      </div>
      {editing && (
        <div className="rounded-2xl border border-brand-100 bg-brand-50/40 p-4 lg:col-span-4">
          {row.tracking_number && (
            <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              คำสั่งซื้อนี้มีเลขพัสดุ {row.tracking_number} แล้ว ถ้าแก้ที่อยู่ เลขนี้จะถูกลบ ต้องยกเลิกพัสดุเดิมใน Flash และส่งไฟล์ใหม่
            </p>
          )}
          <ShippingForm value={draft} onChange={setDraft} errors={draftErrors} disabled={saving === "address"} />
          <div className="mt-3 flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setEditing(false);
                setDraft({ ...EMPTY_SHIPPING, ...row.shipping_address });
                setDraftErrors({});
              }}
              disabled={saving === "address"}
              className="h-10 border-slate-200 text-slate-700"
            >
              ยกเลิก
            </Button>
            <Button onClick={saveAddress} disabled={saving === "address"} className="h-10 bg-brand-700 text-white hover:bg-brand-800">
              {saving === "address" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
              บันทึกที่อยู่
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
