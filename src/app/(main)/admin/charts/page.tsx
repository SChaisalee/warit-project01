"use client";

// Admin charts: paid revenue and new students over time, and purchases per
// course (with the book set vs course only). Numbers follow the overview's
// rules: revenue = paid orders only, students = non-admin accounts.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AdminPageHeader, ErrorState } from "@/components/admin/AdminParts";
import { adminJson } from "@/lib/admin-fetch";

type Point = { date: string; revenue: number; orders: number; students: number };
type CourseRow = { courseId: number; title: string; withBook: number; courseOnly: number; amount: number };
type Charts = { unit: "day" | "month"; series: Point[]; courses: CourseRow[] };

const RANGES = [
  { key: "7", label: "7 วัน" },
  { key: "30", label: "30 วัน" },
  { key: "90", label: "90 วัน" },
  { key: "all", label: "ทั้งหมด" },
] as const;
type RangeKey = (typeof RANGES)[number]["key"];

// Validated pair (dataviz validator, light surface): series 1 / series 2.
const C1 = "#107550"; // brand-600
const C2 = "#D9A514"; // gold-500

const baht = (n: number) => `฿${n.toLocaleString("th-TH", { maximumFractionDigits: 0 })}`;
const count = (n: number) => n.toLocaleString("th-TH");

// date is a Bangkok calendar date (YYYY-MM-DD); format it without shifting.
function dateLabel(date: string, unit: "day" | "month", long = false): string {
  const d = new Date(`${date}T00:00:00Z`);
  return d.toLocaleDateString("th-TH", {
    timeZone: "UTC",
    ...(unit === "month"
      ? { month: long ? "long" : "short", year: long ? "numeric" : "2-digit" }
      : { day: "numeric", month: "short", ...(long ? { year: "numeric" } : {}) }),
  });
}

/** Round the axis top up to 1/2/2.5/5 × 10^n so gridlines land on even values. */
function niceMax(v: number, integer: boolean): number {
  if (v <= 0) return integer ? 2 : 1;
  const p = 10 ** Math.floor(Math.log10(v));
  // Counts (people) skip 2.5 and stay even, so the middle line is a whole number.
  const steps = integer ? [1, 2, 4, 5, 10] : [1, 2, 2.5, 5, 10];
  for (const m of steps) {
    const top = m * p;
    if (top >= v && (!integer || top % 2 === 0)) return top;
  }
  return 10 * p;
}

export default function AdminChartsPage() {
  const [range, setRange] = useState<RangeKey>("30");
  const [result, setResult] = useState<{ key: string; data: Charts | null; error: boolean } | null>(null);
  const [reload, setReload] = useState(0);
  const reqKey = `${range}:${reload}`;

  useEffect(() => {
    let active = true;
    adminJson<Charts>(`/api/admin/charts?range=${range}`)
      .then((d) => active && setResult({ key: reqKey, data: d, error: false }))
      .catch(() => active && setResult({ key: reqKey, data: null, error: true }));
    return () => {
      active = false;
    };
  }, [range, reqKey]);

  const loading = !result || result.key !== reqKey;
  const data = result?.data ?? null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <AdminPageHeader
        title="กราฟ"
        description="ยอดขายนับเฉพาะคำสั่งซื้อที่ชำระเงินสำเร็จ · วันที่ตามเวลาไทย"
      />

      {/* Range filter: one row, above every chart. */}
      <div role="group" aria-label="ช่วงเวลา" className="mb-6 inline-flex rounded-full border border-white/15 bg-white/10 p-1 backdrop-blur-md">
        {RANGES.map((r) => (
          <button
            key={r.key}
            type="button"
            aria-pressed={range === r.key}
            onClick={() => setRange(r.key)}
            className={`h-9 rounded-full px-4 text-sm font-semibold transition-colors ${
              range === r.key ? "bg-white text-brand-900 shadow-sm" : "text-night-body hover:text-night-ink"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {result?.error && result.key === reqKey ? (
        <div className="rounded-3xl border border-white/80 bg-white/80">
          <ErrorState message="โหลดกราฟไม่สำเร็จ" onRetry={() => setReload((n) => n + 1)} />
        </div>
      ) : (
        <div className={`grid gap-6 transition-opacity lg:grid-cols-2 ${loading && data ? "opacity-60" : ""}`} aria-busy={loading}>
          {!data ? (
            Array.from({ length: 3 }, (_, i) => (
              <div key={i} className={`h-80 animate-pulse rounded-3xl bg-white/60 ${i === 2 ? "lg:col-span-2" : ""}`} />
            ))
          ) : (
            <>
              <TimeChart
                title="ยอดขาย"
                unit={data.unit}
                points={data.series}
                value={(p) => p.revenue}
                format={baht}
                extra={(p) => `${count(p.orders)} คำสั่งซื้อ`}
                totalHint={`${count(data.series.reduce((s, p) => s + p.orders, 0))} คำสั่งซื้อ`}
                emptyText="ยังไม่มียอดขายในช่วงนี้"
              />
              <TimeChart
                title="ผู้เรียนใหม่"
                unit={data.unit}
                points={data.series}
                value={(p) => p.students}
                format={(n) => `${count(n)} คน`}
                totalHint="สมัครสมาชิกใหม่ (ไม่นับผู้ดูแล)"
                integer
                emptyText="ยังไม่มีผู้สมัครใหม่ในช่วงนี้"
              />
              <CourseChart rows={data.courses} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Card({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl border border-white/80 bg-white/90 p-5 shadow-sm backdrop-blur-md sm:p-6 ${className}`}>
      <h2 className="text-sm font-semibold text-slate-600">{title}</h2>
      {children}
    </section>
  );
}

function TimeChart({
  title,
  unit,
  points,
  value,
  format,
  extra,
  totalHint,
  emptyText,
  integer = false,
}: {
  title: string;
  unit: "day" | "month";
  points: Point[];
  value: (p: Point) => number;
  format: (n: number) => string;
  extra?: (p: Point) => string;
  totalHint: string;
  emptyText: string;
  integer?: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const values = points.map(value);
  const total = values.reduce((s, v) => s + v, 0);
  const max = niceMax(Math.max(0, ...values), integer);
  const ticks = [max, max / 2, 0];
  // About six date labels whatever the range: first, last and evenly between.
  const labelEvery = Math.max(1, Math.ceil(points.length / 6));
  const dense = points.length > 40;
  const h = hover !== null ? points[hover] : null;

  return (
    <Card title={title}>
      <p className="mt-1 text-2xl font-bold text-slate-900">{format(total)}</p>
      <p className="text-xs text-slate-500">{totalHint}</p>

      {total === 0 ? (
        <p className="flex h-48 items-center justify-center text-sm text-slate-500">{emptyText}</p>
      ) : (
        <div className="mt-5">
          <div className="flex gap-2">
            {/* y-axis labels */}
            <div className="relative h-48 w-14 shrink-0 text-right text-[11px] text-slate-500" aria-hidden="true">
              {ticks.map((t, i) => (
                <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${(i / (ticks.length - 1)) * 100}%` }}>
                  {format(t).replace(" คน", "")}
                </span>
              ))}
            </div>
            <div className="relative h-48 min-w-0 flex-1" onMouseLeave={() => setHover(null)}>
              {/* recessive gridlines */}
              {ticks.map((t, i) => (
                <div
                  key={t}
                  aria-hidden="true"
                  className={`absolute inset-x-0 border-t ${i === ticks.length - 1 ? "border-slate-300" : "border-dashed border-slate-200"}`}
                  style={{ top: `${(i / (ticks.length - 1)) * 100}%` }}
                />
              ))}
              <div className={`absolute inset-0 flex items-end ${dense ? "gap-px" : "gap-0.5"}`} role="img" aria-label={`${title} ${format(total)}`}>
                {points.map((p, i) => {
                  const v = values[i];
                  const pct = (v / max) * 100;
                  return (
                    // The whole column is the hover target, not just the bar.
                    <div
                      key={p.date}
                      className="relative flex h-full min-w-0 flex-1 items-end"
                      onMouseEnter={() => setHover(i)}
                      onFocus={() => setHover(i)}
                      onBlur={() => setHover(null)}
                      tabIndex={v > 0 ? 0 : -1}
                      aria-label={`${dateLabel(p.date, unit, true)}: ${format(v)}`}
                    >
                      {hover === i && <div className="absolute inset-0 rounded bg-slate-900/5" aria-hidden="true" />}
                      {v > 0 && (
                        <div
                          className="relative w-full rounded-t-[4px] transition-opacity"
                          style={{
                            height: `max(${pct}%, 3px)`,
                            background: C1,
                            opacity: hover === null || hover === i ? 1 : 0.55,
                          }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
              {h && hover !== null && (
                <div
                  className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-xl bg-slate-900 px-3 py-2 text-xs text-white shadow-lg"
                  style={{ left: `clamp(60px, ${((hover + 0.5) / points.length) * 100}%, calc(100% - 60px))` }}
                >
                  <div className="text-slate-300">{dateLabel(h.date, unit, true)}</div>
                  <div className="text-sm font-semibold">{format(values[hover])}</div>
                  {extra && <div className="text-slate-300">{extra(h)}</div>}
                </div>
              )}
            </div>
          </div>
          {/* x-axis labels */}
          <div className="ml-16 mt-2 flex text-[11px] text-slate-500" aria-hidden="true">
            {points.map((p, i) => (
              <span key={p.date} className="relative min-w-0 flex-1">
                {(i % labelEvery === 0 || i === points.length - 1) && (i === points.length - 1 || points.length - 1 - i >= labelEvery / 2) && (
                  <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">{dateLabel(p.date, unit)}</span>
                )}
              </span>
            ))}
          </div>
          <TableView
            caption={title}
            head={[unit === "month" ? "เดือน" : "วันที่", title, ...(extra ? ["คำสั่งซื้อ"] : [])]}
            rows={points
              .map((p, i) => ({ p, v: values[i] }))
              .filter(({ v }) => v > 0)
              .reverse()
              .map(({ p, v }) => [dateLabel(p.date, unit, true), format(v), ...(extra ? [extra(p)] : [])])}
          />
        </div>
      )}
    </Card>
  );
}

function CourseChart({ rows }: { rows: CourseRow[] }) {
  const max = Math.max(1, ...rows.map((r) => r.withBook + r.courseOnly));
  const totals = useMemo(
    () => rows.reduce((t, r) => ({ withBook: t.withBook + r.withBook, courseOnly: t.courseOnly + r.courseOnly }), { withBook: 0, courseOnly: 0 }),
    [rows]
  );
  const all = totals.withBook + totals.courseOnly;

  return (
    <Card title="ยอดขายแยกคอร์ส" className="lg:col-span-2">
      {rows.length === 0 ? (
        <p className="flex h-32 items-center justify-center text-sm text-slate-500">ยังไม่มียอดขายในช่วงนี้</p>
      ) : (
        <>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <p className="text-2xl font-bold text-slate-900">{count(all)} รายการ</p>
            <p className="text-sm text-slate-600">
              ซื้อพร้อมหนังสือ {all > 0 ? Math.round((totals.withBook / all) * 100) : 0}%
            </p>
          </div>
          {/* legend (2 series) */}
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm" style={{ background: C1 }} aria-hidden="true" />
              ซื้อพร้อมหนังสือ
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm" style={{ background: C2 }} aria-hidden="true" />
              คอร์สอย่างเดียว
            </span>
          </div>
          <ul className="mt-4 space-y-4">
            {rows.map((r) => {
              const n = r.withBook + r.courseOnly;
              return (
                <li key={r.courseId}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-medium text-slate-800">{r.title}</span>
                    <span className="shrink-0 text-slate-600">
                      {count(n)} รายการ · <span className="font-semibold text-slate-900">{baht(r.amount)}</span>
                    </span>
                  </div>
                  <div className="flex h-7 gap-0.5" style={{ width: `${Math.max((n / max) * 100, 6)}%` }}>
                    {r.withBook > 0 && (
                      <Segment value={r.withBook} total={n} color={C1} label={`ซื้อพร้อมหนังสือ ${count(r.withBook)}`} roundLeft roundRight={r.courseOnly === 0} />
                    )}
                    {r.courseOnly > 0 && (
                      <Segment value={r.courseOnly} total={n} color={C2} label={`คอร์สอย่างเดียว ${count(r.courseOnly)}`} roundLeft={r.withBook === 0} roundRight />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-xs text-slate-500">ยอดเงินคิดจากราคาคอร์สและหนังสือในแต่ละรายการ</p>
          <TableView
            caption="ยอดขายแยกคอร์ส"
            head={["คอร์ส", "พร้อมหนังสือ", "คอร์สอย่างเดียว", "ยอดเงิน"]}
            rows={rows.map((r) => [r.title, count(r.withBook), count(r.courseOnly), baht(r.amount)])}
          />
        </>
      )}
    </Card>
  );
}

function Segment({
  value,
  total,
  color,
  label,
  roundLeft,
  roundRight,
}: {
  value: number;
  total: number;
  color: string;
  label: string;
  roundLeft: boolean;
  roundRight: boolean;
}) {
  return (
    <div
      className={`group relative flex min-w-[28px] items-center justify-center text-xs font-semibold text-white ${roundLeft ? "rounded-l-[4px]" : ""} ${roundRight ? "rounded-r-[4px]" : ""}`}
      style={{ flexGrow: value, flexBasis: 0, background: color }}
      title={`${label} (${Math.round((value / total) * 100)}%)`}
    >
      {/* Labels stay in text ink on a dark chip so the gold segment stays readable. */}
      <span className="rounded bg-slate-900/70 px-1.5 leading-5">{value}</span>
    </div>
  );
}

function TableView({ caption, head, rows }: { caption: string; head: string[]; rows: string[][] }) {
  if (rows.length === 0) return null;
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer select-none text-xs font-medium text-brand-700 hover:underline">ดูเป็นตาราง</summary>
      <div className="mt-2 max-h-64 overflow-auto rounded-xl border border-slate-200">
        <table className="w-full text-left text-xs">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 bg-slate-50 text-slate-600">
            <tr>
              {head.map((c, i) => (
                <th key={c} scope="col" className={`px-3 py-2 font-semibold ${i > 0 ? "text-right" : ""}`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-800">
            {rows.map((r, ri) => (
              <tr key={ri}>
                {r.map((c, i) => (
                  <td key={i} className={`px-3 py-1.5 ${i > 0 ? "text-right tabular-nums" : ""}`}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
