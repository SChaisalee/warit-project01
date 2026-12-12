"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, Clock, CreditCard, GraduationCap, Package, ShoppingBag, Truck, Users } from "lucide-react";
import { CoinIcon, formatCoins } from "@/components/coins/Coin";
import { AdminPageHeader, ErrorState, formatThaiDate } from "@/components/admin/AdminParts";
import { adminJson } from "@/lib/admin-fetch";

type Overview = {
  students: number;
  coursesOnSale: number;
  orders: { total: number; paid: number; pending: number; expired: number; failed: number };
  revenuePaid: number;
  revenue30d: number;
  books: { paidOrders: number; toShip: number; inTransit: number };
  coinsOutstanding: number;
  activity: { id: number; action: string; targetType: string | null; targetId: string | null; actor: string; createdAt: string }[];
};

const ACTION_LABEL: Record<string, string> = {
  "export.students": "ส่งออกรายชื่อนักเรียน",
  "export.shipping": "ส่งออกรายการจัดส่ง",
  "export.orders": "ส่งออกคำสั่งซื้อ",
  "student.view": "เปิดดูข้อมูลนักเรียน",
  "shipping.status": "เปลี่ยนสถานะการจัดส่ง",
  "book.update": "แก้ไขข้อมูลหนังสือ",
  "book.cover": "อัปโหลดปกหนังสือ",
  "course.create": "สร้างคอร์ส",
  "course.update": "แก้ไขคอร์ส",
  "course_preview.delete": "ลบคลิปตัวอย่าง",
  "lesson_video.delete": "ลบวิดีโอบทเรียน",
};

const baht = (n: number) => `฿${n.toLocaleString("th-TH")}`;

function Stat({
  icon: Icon,
  label,
  value,
  hint,
  href,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  hint?: string;
  href?: string;
}) {
  const body = (
    <>
      <div className="flex items-center gap-2 text-sm text-slate-600">
        <Icon className="h-4 w-4 text-brand-600" />
        {label}
      </div>
      <p className="mt-2 text-2xl font-bold tabular-nums text-brand-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </>
  );
  const cls = "block rounded-2xl border border-white/80 bg-white/80 p-5 shadow-sm backdrop-blur-md";
  return href ? (
    <Link href={href} className={`${cls} transition-colors hover:bg-white`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setError(false);
    adminJson<Overview>("/api/admin/overview")
      .then((d) => active && setData(d))
      .catch(() => active && setError(true));
    return () => {
      active = false;
    };
  }, [reload]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <AdminPageHeader title="ภาพรวม" description="ตัวเลขสำคัญของเว็บไซต์ — ยอดขายนับเฉพาะคำสั่งซื้อที่ชำระเงินสำเร็จ" />

      {error ? (
        <div className="rounded-3xl border border-white/80 bg-white/80">
          <ErrorState message="โหลดภาพรวมไม่สำเร็จ" onRetry={() => setReload((r) => r + 1)} />
        </div>
      ) : !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" role="status" aria-label="กำลังโหลด">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-white/60" />
          ))}
        </div>
      ) : (
        <>
          <h2 className="mb-3 text-sm font-semibold text-night-body">ยอดขาย</h2>
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat icon={CreditCard} label="ยอดชำระสำเร็จทั้งหมด" value={baht(data.revenuePaid)} hint={`จาก ${data.orders.paid} คำสั่งซื้อ`} href="/admin/orders" />
            <Stat icon={CreditCard} label="ยอดชำระสำเร็จ 30 วันล่าสุด" value={baht(data.revenue30d)} />
            <Stat icon={Clock} label="รอชำระเงิน" value={data.orders.pending} hint={`หมดอายุแล้ว ${data.orders.expired} · ไม่สำเร็จ ${data.orders.failed}`} href="/admin/orders" />
            <Stat icon={ShoppingBag} label="คำสั่งซื้อทั้งหมด" value={data.orders.total} hint="รวมทุกสถานะ (ไม่ใช่ยอดขาย)" href="/admin/orders" />
          </div>

          <h2 className="mb-3 text-sm font-semibold text-night-body">ผู้เรียนและคอร์ส</h2>
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat icon={Users} label="ผู้เรียนทั้งหมด" value={data.students} href="/admin/students" />
            <Stat icon={GraduationCap} label="คอร์สที่เปิดขาย" value={data.coursesOnSale} href="/admin" />
            <Stat icon={CoinIcon} label="เหรียญคงเหลือรวม" value={formatCoins(data.coinsOutstanding)} />
            <Stat icon={BookOpen} label="คำสั่งซื้อที่มีหนังสือ (ชำระแล้ว)" value={data.books.paidOrders} href="/admin/shipping" />
          </div>

          <h2 className="mb-3 text-sm font-semibold text-night-body">การจัดส่งหนังสือ</h2>
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat icon={Package} label="รอจัดส่ง" value={data.books.toShip} href="/admin/shipping" />
            <Stat icon={Truck} label="กำลังจัดส่ง" value={data.books.inTransit} href="/admin/shipping" />
          </div>

          <h2 className="mb-3 text-sm font-semibold text-night-body">กิจกรรมล่าสุดของผู้ดูแล</h2>
          <div className="overflow-hidden rounded-3xl border border-white/80 bg-white/80 shadow-sm backdrop-blur-md">
            {data.activity.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-600">ยังไม่มีกิจกรรมที่บันทึกไว้</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {data.activity.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <span className="text-slate-800">
                      <span className="font-medium">{a.actor}</span> · {ACTION_LABEL[a.action] ?? a.action}
                      {a.targetId && <span className="ml-1 font-mono text-xs text-slate-500">{a.targetId.slice(0, 8)}</span>}
                    </span>
                    <span className="text-xs text-slate-500">{formatThaiDate(a.createdAt, true)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
