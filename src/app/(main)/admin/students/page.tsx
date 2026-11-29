"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CoinIcon, formatCoins } from "@/components/coins/Coin";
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
import type { StudentRow, StudentSort } from "@/lib/admin-students";

type ListResponse = { rows: StudentRow[]; total: number; page: number; pageSize: number };

const COLUMNS: { key: StudentSort; label: string; numeric?: boolean }[] = [
  { key: "name", label: "ชื่อผู้เรียน" },
  { key: "email", label: "อีเมล" },
  { key: "created_at", label: "วันที่สมัคร" },
  { key: "courses", label: "คอร์สที่ซื้อ", numeric: true },
  { key: "completed", label: "บทที่เรียนจบ", numeric: true },
  { key: "coins", label: "เหรียญ", numeric: true },
];

export default function AdminStudentsPage() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState(""); // debounced
  const [sort, setSort] = useState<StudentSort>("created_at");
  const [desc, setDesc] = useState(true);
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
    (extra: Record<string, string> = {}) =>
      new URLSearchParams({ search: query, sort, dir: desc ? "desc" : "asc", ...extra }).toString(),
    [query, sort, desc]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    adminJson<ListResponse>(`/api/admin/students?${qs({ page: String(page), pageSize: String(pageSize) })}`)
      .then((d) => active && setData(d))
      .catch(() => active && setError("โหลดรายชื่อนักเรียนไม่สำเร็จ"))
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

  const toggleSort = (key: StudentSort) => {
    if (sort === key) setDesc((d) => !d);
    else {
      setSort(key);
      setDesc(key === "created_at" || key === "courses" || key === "completed" || key === "coins");
    }
    setPage(1);
  };

  const rows = data?.rows ?? [];
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.user_id));
  const toggleAllOnPage = () =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (allOnPage) rows.forEach((r) => next.delete(r.user_id));
      else rows.forEach((r) => next.add(r.user_id));
      return next;
    });

  const runExport = async (mode: "selected" | "all") => {
    setExporting(mode);
    try {
      await downloadCsv(
        `/api/admin/students/export?${qs(mode === "selected" ? { ids: [...selected].join(",") } : {})}`
      );
      setToast({ message: "ดาวน์โหลดไฟล์ CSV แล้ว", tone: "success" });
    } catch {
      setToast({ message: "ส่งออกไม่สำเร็จ กรุณาลองใหม่", tone: "error" });
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <AdminPageHeader
        title="นักเรียน"
        description="ข้อมูลผู้เรียน ความคืบหน้า และเหรียญสะสม"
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
              Export ทั้งหมด CSV
            </Button>
          </>
        }
      />

      <div className="mb-4 max-w-md">
        <label htmlFor="student-search" className="sr-only">
          ค้นหาจากชื่อหรืออีเมล
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            id="student-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาจากชื่อหรืออีเมล"
            className="h-11 bg-white pl-10"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-white/80 bg-white/80 shadow-sm backdrop-blur-md">
        {error ? (
          <ErrorState message={error} onRetry={() => setReload((r) => r + 1)} />
        ) : loading && !data ? (
          <TableSkeleton />
        ) : rows.length === 0 ? (
          <EmptyState
            title={query ? "ไม่พบนักเรียนที่ตรงกับคำค้นหา" : "ยังไม่มีนักเรียน"}
            hint={query ? "ลองค้นหาด้วยชื่อหรืออีเมลอื่น" : "นักเรียนที่สมัครสมาชิกจะแสดงที่นี่"}
          />
        ) : (
          <div className={`overflow-x-auto ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-brand-50/70 text-left text-slate-700">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={allOnPage}
                      onChange={toggleAllOnPage}
                      aria-label="เลือกทุกคนในหน้านี้"
                      className="h-4 w-4 accent-brand-700"
                    />
                  </th>
                  {COLUMNS.map((c) => (
                    <th
                      key={c.key}
                      className={`px-3 py-3 font-semibold ${c.numeric ? "text-right" : ""}`}
                      aria-sort={sort === c.key ? (desc ? "descending" : "ascending") : "none"}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(c.key)}
                        className={`inline-flex items-center gap-1 rounded hover:text-brand-800 ${c.numeric ? "flex-row-reverse" : ""}`}
                      >
                        {c.label}
                        {sort === c.key ? (
                          desc ? <ArrowDown className="h-3.5 w-3.5" /> : <ArrowUp className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />
                        )}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.user_id} className="hover:bg-brand-50/40">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selected.has(r.user_id)}
                        onChange={() =>
                          setSelected((cur) => {
                            const next = new Set(cur);
                            if (next.has(r.user_id)) next.delete(r.user_id);
                            else next.add(r.user_id);
                            return next;
                          })
                        }
                        aria-label={`เลือก ${r.full_name || r.email || "ผู้เรียน"}`}
                        className="h-4 w-4 accent-brand-700"
                      />
                    </td>
                    <td className="px-3 py-3">
                      <Link
                        href={`/admin/students/${r.user_id}`}
                        className="font-medium text-brand-800 hover:text-brand-950 hover:underline"
                      >
                        {r.full_name || "ยังไม่ได้ตั้งชื่อ"}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-slate-700">{r.email ?? "—"}</td>
                    <td className="px-3 py-3 text-slate-700">{formatThaiDate(r.created_at)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{r.courses_count}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{r.completed_lessons}</td>
                    <td className="px-3 py-3 text-right">
                      <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-gold-900">
                        <CoinIcon className="h-4 w-4" />
                        {formatCoins(r.coins)}
                      </span>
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
