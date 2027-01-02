"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AdminPageHeader,
  EmptyState,
  ErrorState,
  Pagination,
  TableSkeleton,
  Toast,
} from "@/components/admin/AdminParts";
import { adminFetch, adminJson, downloadCsv, useAdminJson } from "@/lib/admin-fetch";
import { SHIPPING_STATUS_LABEL, type ShippingStatus } from "@/lib/shipping-status";
import { type ListResponse, type ImportPreview, type Tone } from "./_components/types";
import { ShippingRow } from "./_components/ShippingRow";
import { StepPanel, ImportPreviewPanel } from "./_components/ImportPanels";

const TABS: (ShippingStatus | "")[] = ["pending", "packing", "shipping", "delivered", "returned", "cancelled", ""];

export default function AdminShippingPage() {
  const [status, setStatus] = useState<ShippingStatus | "">("pending");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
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

  const listPath = `/api/admin/shipping?${qs({ page: String(page), pageSize: String(pageSize) })}`;
  const { data, error: loadError, loading } = useAdminJson<ListResponse>(listPath, reload);
  const error = loadError ? "โหลดรายการจัดส่งไม่สำเร็จ" : null;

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
      const check = (await downloadCsv(`/api/admin/shipping/flash-export?${qs(params)}`)).get("X-Flash-Check");
      if (check) notify(`ดาวน์โหลดแล้ว แต่ชื่อ ที่อยู่ หรือหมายเหตุยาวเกินที่ Flash รับ ตรวจก่อนนำเข้า: ${check}`, "error");
      else notify("ดาวน์โหลดไฟล์ Flash (.xlsx) แล้ว");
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
        <label className="text-sm text-night-body">
          <span className="mb-1 block">สั่งซื้อตั้งแต่วันที่</span>
          <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="h-10 bg-white" />
        </label>
        <label className="text-sm text-night-body">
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

