"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BookOpen, ChevronRight, PackageCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { orderRef } from "@/lib/flash";
import { DeliveryProgress } from "./DeliveryProgress";
import { ConfirmDeliveryButton } from "./ConfirmDeliveryButton";

export type Delivery = {
  id: string;
  paid_at: string | null;
  shipping_status: string | null;
  tracking_number: string | null;
  order_items: { course_id: number; course_title: string | null; book_title: string | null; book_qty: number }[];
};

// The student's paid book orders (own orders only, via RLS). rows is null
// while loading; an empty list means they never ordered a book.
export function useBookDeliveries(userId: string | undefined) {
  const [rows, setRows] = useState<Delivery[] | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void supabase
      .from("orders")
      .select("id, paid_at, shipping_status, tracking_number, order_items(course_id, course_title, book_title, book_qty)")
      .eq("user_id", userId)
      .eq("status", "paid")
      .not("shipping_address", "is", null)
      .order("paid_at", { ascending: false })
      .limit(20)
      .then(({ data }) => {
        if (active) setRows((data ?? []) as Delivery[]);
      });
    return () => {
      active = false;
    };
  }, [userId, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);
  return { rows, reload };
}

/** Courses whose book the student already has (or has on the way). */
export function bookCourseIds(rows: Delivery[]): Set<number> {
  const ids = new Set<number>();
  for (const o of rows) {
    if (o.shipping_status === "cancelled") continue;
    for (const i of o.order_items) if (i.book_qty > 0) ids.add(i.course_id);
  }
  return ids;
}

/** Orders still on their way (not delivered and not cancelled). */
export function inTransitCount(rows: Delivery[]): number {
  return rows.filter((o) => o.shipping_status !== "delivered" && o.shipping_status !== "cancelled").length;
}

function thaiDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "2-digit",
    timeZone: "Asia/Bangkok",
  });
}

// "หนังสือของฉัน": one card per book order with its delivery progress and
// Flash tracking number. Orders on their way come first, delivered ones after.
export function BookDeliveriesList({ rows, onChanged }: { rows: Delivery[]; onChanged: () => void }) {
  const isDone = (o: Delivery) => o.shipping_status === "delivered" || o.shipping_status === "cancelled";
  const active = rows.filter((o) => !isDone(o));
  const finished = rows.filter(isDone);

  return (
    <div className="space-y-8">
      {active.length > 0 && (
        <ul className="grid items-start gap-4 lg:grid-cols-2">
          {active.map((o) => (
            <BookCard key={o.id} order={o} onChanged={onChanged} />
          ))}
        </ul>
      )}
      {finished.length > 0 && (
        <section aria-labelledby="books-received-heading">
          <h2 id="books-received-heading" className="mb-3 flex items-center gap-2 text-sm font-semibold text-night-muted">
            <PackageCheck className="h-4 w-4" />
            ได้รับแล้ว
          </h2>
          <ul className="grid items-start gap-4 lg:grid-cols-2">
            {finished.map((o) => (
              <BookCard key={o.id} order={o} onChanged={onChanged} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function BookCard({ order: o, onChanged }: { order: Delivery; onChanged: () => void }) {
  const books = o.order_items.filter((i) => i.book_qty > 0);
  const courses = [...new Set(books.map((b) => b.course_title).filter(Boolean))];
  return (
    <li className="rounded-3xl border border-white/80 bg-white/90 p-5 shadow-sm backdrop-blur-md">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gold-100 text-gold-800">
          <BookOpen className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900 line-clamp-2">
            {books.map((b) => (b.book_qty > 1 ? `${b.book_title} × ${b.book_qty}` : b.book_title)).join(", ")}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {courses.length > 0 && <>คอร์ส {courses.join(", ")} · </>}
            <span className="whitespace-nowrap">สั่งเมื่อ {thaiDate(o.paid_at)}</span> ·{" "}
            <span className="whitespace-nowrap font-mono">{orderRef(o.id)}</span>
          </p>
        </div>
        <Link
          href={`/checkout/${o.id}`}
          className="inline-flex shrink-0 items-center text-xs font-medium text-brand-700 hover:underline"
        >
          รายละเอียด
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <DeliveryProgress status={o.shipping_status} trackingNumber={o.tracking_number} />
      {o.shipping_status === "shipping" && <ConfirmDeliveryButton orderId={o.id} onConfirmed={onChanged} />}
    </li>
  );
}
