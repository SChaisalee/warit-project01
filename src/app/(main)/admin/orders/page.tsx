"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, BookOpen, Download, Loader2, Search } from "lucide-react";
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
import type { AdminOrderRow } from "@/lib/admin-orders";
import {
  ORDER_FILTERS,
  ORDER_FILTER_LABEL,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_STYLE,
  type OrderFilter,
} from "@/lib/order-status";
import { SHIPPING_STATUS_LABEL, SHIPPING_STATUS_STYLE, type ShippingStatus } from "@/lib/shipping-status";

type ListResponse = { rows: AdminOrderRow[]; total: number; page: number; pageSize: number };

const baht = (satang: number) => `฿${(satang / 100).toLocaleString("th-TH")}`;

export default function AdminOrdersPage() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<OrderFilter>("all");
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

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const qs = useCallback(
    (extra: Record<string, string> = {}) => {
      const p = new URLSearchParams({ search: query, filter, ...extra });
      if (from) p.set("from", from);
      if (to) p.set("to", to);
      return p.toString();
    },
    [query, filter, from, to]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    adminJson<ListResponse>(`/api/admin/orders?${qs({ page: String(page), pageSize: String(pageSize) })}`)
      .then((d) => active && setData(d))
      .catch(() => active && setError("โหลดคำสั่งซื้อไม่สำเร็จ"))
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

  const rows = data?.rows ?? [];
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.order_id));
  const toggleAllOnPage = () =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (allOnPage) rows.forEach((r) => next.delete(r.order_id));
      else rows.forEach((r) => next.add(r.order_id));
      return next;
    });

  const runExport = async (mode: "selected" | "all") => {
    setExporting(mode);
    try {
      await downloadCsv(`/api/admin/orders/export?${qs(mode === "selected" ? { ids: [...selected].join(",") } : {})}`);
      setToast({ message: "ดาวน์โหลดไฟล์ CSV แล้ว", tone: "success" });
    } catch {
      setToast({ message: "ส่งออกไม่สำเร็จ กรุณาลองใหม่", tone: "error" });
    } finally {
      setExporting(null);
    }
  };

  const changeFilter = (f: OrderFilter) => {
    setFilter(f);
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <AdminPageHeader
        title="คำสั่งซื้อ"
        description="ค้นหาด้วยเลขคำสั่งซื้อ ชื่อ หรืออีเมลผู้ซื้อ — ยอด “ชำระแล้ว” นับเฉพาะคำสั่งซื้อที่จ่ายสำเร็จ"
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

      <div role="group" aria-label="กรองตามสถานะ" className="mb-4 flex flex-wrap gap-2">
        {ORDER_FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => changeFilter(f)}
            aria-pressed={filter === f}
            className={`h-9 rounded-full px-4 text-sm font-medium transition-colors ${
              filter === f ? "bg-brand-700 text-white" : "bg-white/80 text-brand-800 hover:bg-white"
            }`}
          >
            {ORDER_FILTER_LABEL[f]}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-full max-w-md">
          <label htmlFor="order-search" className="sr-only">
            ค้นหาด้วยเลขคำสั่งซื้อ ชื่อ หรืออีเมล
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="order-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="เลขคำสั่งซื้อ ชื่อ หรืออีเมล"
              className="h-11 bg-white pl-10"
            />
          </div>
        </div>
        <label className="text-sm text-night-body">
          <span className="mb-1 block">ตั้งแต่วันที่</span>
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
            className="h-11 rounded-lg border border-slate-200 bg-white px-3"
          />
        </label>
        <label className="text-sm text-night-body">
          <span className="mb-1 block">ถึงวันที่</span>
          <input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
            className="h-11 rounded-lg border border-slate-200 bg-white px-3"
          />
        </label>
      </div>

      <div className="overflow-hidden rounded-3xl border border-white/80 bg-white/80 shadow-sm backdrop-blur-md">
        {error ? (
          <ErrorState message={error} onRetry={() => setReload((r) => r + 1)} />
        ) : loading && !data ? (
          <TableSkeleton />
        ) : rows.length === 0 ? (
          <EmptyState
            title="ไม่พบคำสั่งซื้อ"
            hint={query || filter !== "all" || from || to ? "ลองเปลี่ยนคำค้นหาหรือตัวกรอง" : "คำสั่งซื้อใหม่จะแสดงที่นี่"}
          />
        ) : (
          <div className={`overflow-x-auto ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
            <table className="w-full min-w-[960px] text-sm">
              <thead className="bg-brand-50/70 text-left text-slate-700">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={allOnPage}
                      onChange={toggleAllOnPage}
                      aria-label="เลือกทุกคำสั่งซื้อในหน้านี้"
                      className="h-4 w-4 accent-brand-700"
                    />
                  </th>
                  <th className="px-3 py-3 font-semibold">คำสั่งซื้อ</th>
                  <th className="px-3 py-3 font-semibold">ผู้ซื้อ</th>
                  <th className="px-3 py-3 font-semibold">รายการ</th>
                  <th className="px-3 py-3 text-right font-semibold">ยอดเงิน</th>
                  <th className="px-3 py-3 font-semibold">การชำระ</th>
                  <th className="px-3 py-3 font-semibold">การจัดส่ง</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.order_id} className="align-top hover:bg-brand-50/40">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selected.has(r.order_id)}
                        onChange={() =>
                          setSelected((cur) => {
                            const next = new Set(cur);
                            if (next.has(r.order_id)) next.delete(r.order_id);
                            else next.add(r.order_id);
                            return next;
                          })
                        }
                        aria-label={`เลือกคำสั่งซื้อ ${r.order_id.slice(0, 8)}`}
                        className="h-4 w-4 accent-brand-700"
                      />
                    </td>
                    <td className="px-3 py-3">
                      <span className="font-mono text-xs text-slate-800" title={r.order_id}>
                        #{r.order_id.slice(0, 8).toUpperCase()}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">{formatThaiDate(r.created_at, true)}</span>
                    </td>
                    <td className="px-3 py-3">
                      <Link
                        href={`/admin/students/${r.user_id}`}
                        className="font-medium text-brand-800 hover:text-brand-950 hover:underline"
                      >
                        {r.full_name || "ยังไม่ได้ตั้งชื่อ"}
                      </Link>
                      <span className="block text-xs text-slate-500">{r.email ?? "—"}</span>
                    </td>
                    <td className="max-w-xs px-3 py-3 text-slate-700">
                      <span className="line-clamp-2">{r.course_titles ?? "—"}</span>
                      {r.book_qty > 0 && (
                        <span className="mt-1 inline-flex items-center gap-1 text-xs text-brand-700">
                          <BookOpen className="h-3.5 w-3.5" />
                          หนังสือ {r.book_qty} เล่ม
                        </span>
                      )}
                      {r.duplicate_note && (
                        <span
                          className="mt-1.5 flex items-start gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900"
                          title="ระบบไม่ได้คืนเงินอัตโนมัติ คืนเงินออเดอร์ที่ซ้ำได้ที่ Stripe Dashboard → Payments"
                        >
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span>{r.duplicate_note} · ต้องคืนเงิน</span>
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {baht(r.total_amount)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          ORDER_STATUS_STYLE[r.display_status] ?? ORDER_STATUS_STYLE.expired
                        }`}
                      >
                        {ORDER_STATUS_LABEL[r.display_status] ?? r.display_status}
                      </span>
                      {r.paid_at && <span className="mt-1 block text-xs text-slate-500">{formatThaiDate(r.paid_at, true)}</span>}
                    </td>
                    <td className="px-3 py-3">
                      {r.shipping_status ? (
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            SHIPPING_STATUS_STYLE[r.shipping_status as ShippingStatus] ?? ""
                          }`}
                        >
                          {SHIPPING_STATUS_LABEL[r.shipping_status as ShippingStatus] ?? r.shipping_status}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
