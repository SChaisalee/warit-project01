"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowLeft, ArrowUpRight, BookOpen, Coins, Package, User } from "lucide-react";
import { CoinIcon, formatCoins } from "@/components/coins/Coin";
import { ErrorState, formatThaiDate, TableSkeleton } from "@/components/admin/AdminParts";
import { adminJson } from "@/lib/admin-fetch";
import { formatAddress, type ShippingAddress } from "@/lib/shipping";
import { SHIPPING_STATUS_LABEL, type ShippingStatus } from "@/lib/shipping-status";

type Detail = {
  profile: { id: string; full_name: string | null; email: string | null; created_at: string; is_admin: boolean };
  courses: {
    course_id: number;
    title: string;
    acquired_at: string;
    access: "active";
    total_lessons: number;
    completed_lessons: number;
    percent: number | null;
    last_studied_at: string | null;
  }[];
  completed_lessons_total: number;
  coins: {
    balance: number;
    transactions: { id: number; amount: number; kind: string; source: string; reason: string; created_at: string }[];
  };
  orders: {
    id: string;
    status: string;
    total_amount: number;
    created_at: string;
    paid_at: string | null;
    shipping_address: ShippingAddress | null;
    shipping_status: ShippingStatus | null;
    order_items: { course_id: number; course_title: string; price: number; book_title: string | null; book_price: number; book_qty: number; book_only?: boolean }[];
  }[];
};

const ORDER_STATUS: Record<string, string> = {
  pending: "รอชำระเงิน",
  paid: "ชำระแล้ว",
  failed: "ไม่สำเร็จ",
  expired: "หมดอายุ",
  cancelled: "ยกเลิก",
};
const KIND_LABEL: Record<string, string> = {
  earn: "ได้รับ",
  spend: "ใช้",
  admin_grant: "ผู้สอนมอบให้",
  admin_deduct: "ผู้สอนปรับลด",
};

function Card({ icon: Icon, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-white/80 bg-white/80 p-5 shadow-sm backdrop-blur-md sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
        <Icon className="h-5 w-5 text-brand-700" />
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function AdminStudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setError(null);
    adminJson<Detail>(`/api/admin/students/${id}`)
      .then((d) => active && setData(d))
      .catch((e: Error) => active && setError(e.message === "not_found" ? "ไม่พบผู้เรียนคนนี้" : "โหลดข้อมูลไม่สำเร็จ"));
    return () => {
      active = false;
    };
  }, [id, reload]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <Link href="/admin/students" className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
        <ArrowLeft className="h-4 w-4" />
        กลับไปรายชื่อนักเรียน
      </Link>

      {error ? (
        <div className="rounded-3xl border border-white/80 bg-white/80">
          <ErrorState message={error} onRetry={() => setReload((r) => r + 1)} />
        </div>
      ) : !data ? (
        <div className="rounded-3xl border border-white/80 bg-white/80">
          <TableSkeleton rows={8} cols={3} />
        </div>
      ) : (
        <div className="space-y-6">
          <h1 className="text-3xl font-bold text-night-ink">{data.profile.full_name || "ยังไม่ได้ตั้งชื่อ"}</h1>

          {/* A. Personal */}
          <Card icon={User} title="ข้อมูลส่วนตัว">
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <Info label="ชื่อ" value={data.profile.full_name || "—"} />
              <Info label="อีเมล" value={data.profile.email || "—"} />
              <Info label="วันที่สมัครสมาชิก" value={formatThaiDate(data.profile.created_at)} />
              <Info label="User ID" value={data.profile.id} mono />
            </dl>
          </Card>

          {/* B. Learning */}
          <Card icon={BookOpen} title={`การเรียน · เรียนจบแล้ว ${data.completed_lessons_total} บท`}>
            {data.courses.length === 0 ? (
              <p className="text-sm text-slate-600">ยังไม่มีคอร์สที่ซื้อ</p>
            ) : (
              <ul className="space-y-3">
                {data.courses.map((c) => (
                  <li key={c.course_id} className="rounded-2xl border border-slate-100 bg-white p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">{c.title}</p>
                        <p className="text-xs text-slate-500">
                          ได้รับสิทธิ์ {formatThaiDate(c.acquired_at)} · เรียนล่าสุด {formatThaiDate(c.last_studied_at, true)}
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">มีสิทธิ์เรียน</span>
                    </div>
                    <div className="mt-3 flex items-center gap-3 text-sm">
                      <div
                        className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"
                        role="progressbar"
                        aria-valuenow={c.percent ?? 0}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`ความคืบหน้า ${c.title}`}
                      >
                        <div className="h-full rounded-full bg-brand-600" style={{ width: `${c.percent ?? 0}%` }} />
                      </div>
                      <span className="whitespace-nowrap tabular-nums text-slate-700">
                        {c.total_lessons > 0
                          ? `${c.completed_lessons}/${c.total_lessons} บท (${c.percent}%)`
                          : "ยังไม่มีบทเรียนในระบบ"}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* C. Coins */}
          <Card icon={Coins} title="เหรียญ">
            <div className="mb-4 flex items-center gap-2">
              <CoinIcon className="h-8 w-8" />
              <span className="text-2xl font-bold tabular-nums text-gold-900">{formatCoins(data.coins.balance)}</span>
              <span className="text-sm text-slate-600">เหรียญ</span>
            </div>
            {data.coins.transactions.length === 0 ? (
              <p className="text-sm text-slate-600">ยังไม่มีประวัติการได้รับหรือใช้เหรียญ</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead className="text-left text-slate-600">
                    <tr>
                      <th className="py-2 pr-3 font-medium">วันที่</th>
                      <th className="py-2 pr-3 font-medium">ประเภท</th>
                      <th className="py-2 pr-3 font-medium">เหตุผล</th>
                      <th className="py-2 text-right font-medium">จำนวน</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.coins.transactions.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2 pr-3 text-slate-700">{formatThaiDate(t.created_at, true)}</td>
                        <td className="py-2 pr-3">
                          <span className="inline-flex items-center gap-1">
                            {t.amount > 0 ? <ArrowUpRight className="h-4 w-4 text-emerald-600" /> : <ArrowDownRight className="h-4 w-4 text-red-600" />}
                            {KIND_LABEL[t.kind] ?? t.kind}
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-slate-700">{t.reason || t.source}</td>
                        <td className={`py-2 text-right font-semibold tabular-nums ${t.amount > 0 ? "text-emerald-700" : "text-red-700"}`}>
                          {t.amount > 0 ? "+" : ""}
                          {formatCoins(t.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* D. Orders & shipping */}
          <Card icon={Package} title="คำสั่งซื้อและการจัดส่ง">
            {data.orders.length === 0 ? (
              <p className="text-sm text-slate-600">ยังไม่มีคำสั่งซื้อ</p>
            ) : (
              <ul className="space-y-3">
                {data.orders.map((o) => {
                  const books = o.order_items.filter((i) => i.book_qty > 0);
                  return (
                    <li key={o.id} className="rounded-2xl border border-slate-100 bg-white p-4 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs text-slate-500">#{o.id.slice(0, 8)}</span>
                        <span className="text-slate-600">{formatThaiDate(o.created_at, true)}</span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {ORDER_STATUS[o.status] ?? o.status}
                        </span>
                        <span className="font-semibold text-slate-900">฿{(o.total_amount / 100).toLocaleString()}</span>
                      </div>
                      <ul className="mt-2 space-y-0.5 text-slate-700">
                        {o.order_items.map((i) => (
                          <li key={i.course_id}>
                            {i.book_only ? "หนังสือภายหลัง · " : ""}
                            {i.course_title}
                            {i.book_qty > 0 && (
                              <span className="text-brand-700"> + {i.book_title}{i.book_qty > 1 ? ` × ${i.book_qty}` : ""}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                      {o.shipping_address && (
                        <div className="mt-3 rounded-xl bg-brand-50/70 p-3">
                          <p className="font-medium text-slate-900">
                            {o.shipping_address.recipient_name} · {o.shipping_address.phone}
                          </p>
                          <p className="text-slate-700">{formatAddress(o.shipping_address)}</p>
                          {o.shipping_address.note && <p className="text-xs text-slate-500">หมายเหตุ: {o.shipping_address.note}</p>}
                          <p className="mt-1 text-xs text-slate-600">
                            หนังสือ {books.reduce((s, b) => s + b.book_qty, 0)} เล่ม · สถานะจัดส่ง:{" "}
                            <span className="font-semibold">{o.shipping_status ? SHIPPING_STATUS_LABEL[o.shipping_status] : "รอชำระเงิน"}</span>
                          </p>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

function Info({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className={`mt-0.5 break-all text-slate-900 ${mono ? "font-mono text-xs" : ""}`}>{value}</dd>
    </div>
  );
}
