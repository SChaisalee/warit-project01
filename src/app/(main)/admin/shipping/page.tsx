"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BookOpen, Download, Loader2, MapPin, Phone, Save } from "lucide-react";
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
import { adminJson, downloadCsv } from "@/lib/admin-fetch";
import { formatAddress, type ShippingAddress } from "@/lib/shipping";
import {
  SHIPPING_STATUSES,
  SHIPPING_STATUS_LABEL,
  SHIPPING_STATUS_STYLE,
  type ShippingStatus,
} from "@/lib/shipping-status";

type Row = {
  id: string;
  user_id: string;
  created_at: string;
  total_amount: number;
  shipping_address: ShippingAddress;
  shipping_status: ShippingStatus | null;
  shipping_updated_at: string | null;
  order_items: { course_id: number; course_title: string; book_title: string | null; book_qty: number }[];
  customer: { full_name: string | null; email: string | null } | null;
  history: { from_status: string | null; to_status: ShippingStatus; note: string | null; created_at: string }[];
};
type ListResponse = { rows: Row[]; total: number };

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
  const [exporting, setExporting] = useState<"selected" | "all" | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);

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
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const runExport = async (mode: "selected" | "all") => {
    setExporting(mode);
    try {
      await downloadCsv(`/api/admin/shipping/export?${qs(mode === "selected" ? { ids: [...selected].join(",") } : {})}`);
      setToast({ message: "ดาวน์โหลดไฟล์ CSV แล้ว", tone: "success" });
    } catch {
      setToast({ message: "ส่งออกไม่สำเร็จ กรุณาลองใหม่", tone: "error" });
    } finally {
      setExporting(null);
    }
  };

  const rows = data?.rows ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <AdminPageHeader
        title="การจัดส่งหนังสือ"
        description="คำสั่งซื้อที่ชำระแล้วและมีหนังสือต้องจัดส่ง"
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => runExport("selected")}
              disabled={selected.size === 0 || exporting !== null}
              className="h-10 border-brand-200 text-brand-700 hover:bg-brand-50"
            >
              {exporting === "selected" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />}
              Export ที่เลือก ({selected.size})
            </Button>
            <Button
              onClick={() => runExport("all")}
              disabled={exporting !== null || (data?.total ?? 0) === 0}
              className="h-10 bg-brand-700 text-white hover:bg-brand-800"
            >
              {exporting === "all" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />}
              Export ตามตัวกรอง CSV
            </Button>
          </>
        }
      />

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div role="group" aria-label="กรองตามสถานะ" className="flex flex-wrap gap-1.5">
          {([["", "ทั้งหมด"], ...SHIPPING_STATUSES.map((s) => [s, SHIPPING_STATUS_LABEL[s]])] as [string, string][]).map(
            ([value, label]) => (
              <button
                key={value || "all"}
                type="button"
                aria-pressed={status === value}
                onClick={() => {
                  setStatus(value as ShippingStatus | "");
                  setPage(1);
                  setSelected(new Set());
                }}
                className={`h-10 rounded-full px-4 text-sm font-medium transition-colors ${
                  status === value ? "bg-brand-700 text-white" : "bg-white/80 text-brand-800 hover:bg-white"
                }`}
              >
                {label}
              </button>
            )
          )}
        </div>
        <label className="text-sm text-slate-700">
          <span className="mb-1 block">ตั้งแต่วันที่</span>
          <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="h-10 bg-white" />
        </label>
        <label className="text-sm text-slate-700">
          <span className="mb-1 block">ถึงวันที่</span>
          <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="h-10 bg-white" />
        </label>
      </div>

      <div className="overflow-hidden rounded-3xl border border-white/80 bg-white/80 shadow-sm backdrop-blur-md">
        {error ? (
          <ErrorState message={error} onRetry={() => setReload((r) => r + 1)} />
        ) : loading && !data ? (
          <TableSkeleton rows={4} cols={4} />
        ) : rows.length === 0 ? (
          <EmptyState title="ไม่มีคำสั่งซื้อที่ต้องจัดส่งในตัวกรองนี้" hint="คำสั่งซื้อที่ชำระเงินแล้วและมีหนังสือจะแสดงที่นี่" />
        ) : (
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
                onSaved={(message, ok) => {
                  setToast({ message, tone: ok ? "success" : "error" });
                  if (ok) setReload((r) => r + 1);
                }}
              />
            ))}
          </ul>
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

function ShippingRow({
  row,
  checked,
  onCheck,
  onSaved,
}: {
  row: Row;
  checked: boolean;
  onCheck: () => void;
  onSaved: (message: string, ok: boolean) => void;
}) {
  const [next, setNext] = useState<ShippingStatus>(row.shipping_status ?? "pending");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const a = row.shipping_address;
  const books = row.order_items.filter((i) => i.book_qty > 0);
  // A note travels with a status change (it's stored on that history row).
  const changed = next !== row.shipping_status;

  const save = async () => {
    setSaving(true);
    try {
      await adminJson(`/api/admin/shipping/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next, note }),
      });
      setNote("");
      onSaved(`อัปเดตสถานะเป็น "${SHIPPING_STATUS_LABEL[next]}" แล้ว`, true);
    } catch (e) {
      onSaved((e as Error).message || "บันทึกไม่สำเร็จ", false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[auto_1fr_1fr_auto]">
      <input
        type="checkbox"
        checked={checked}
        onChange={onCheck}
        aria-label={`เลือกคำสั่งซื้อ ${row.id.slice(0, 8)}`}
        className="mt-1 h-4 w-4 accent-brand-700"
      />
      <div className="min-w-0 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-slate-500">#{row.id.slice(0, 8)}</span>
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
        {row.customer && (
          <p className="mt-1 text-xs text-slate-500">
            ผู้สั่งซื้อ:{" "}
            <Link href={`/admin/students/${row.user_id}`} className="text-brand-700 hover:underline">
              {row.customer.full_name || row.customer.email}
            </Link>
          </p>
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
        <p className="mt-2 font-semibold text-slate-900">ยอดชำระ ฿{(row.total_amount / 100).toLocaleString()}</p>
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
      <div className="flex flex-col gap-2 lg:w-56">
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
            <option key={s} value={s}>
              {SHIPPING_STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="หมายเหตุพร้อมสถานะใหม่ เช่น เลขพัสดุ"
          maxLength={500}
          aria-label="หมายเหตุการเปลี่ยนสถานะ"
          className="h-10 bg-white"
        />
        <Button onClick={save} disabled={!changed || saving} className="h-10 bg-brand-700 text-white hover:bg-brand-800">
          {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
          บันทึก
        </Button>
      </div>
    </li>
  );
}
