"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, ChevronRight } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { orderRef } from "@/lib/flash";
import { DeliveryProgress } from "./DeliveryProgress";
import { ConfirmDeliveryButton } from "./ConfirmDeliveryButton";

type Delivery = {
  id: string;
  paid_at: string | null;
  shipping_status: string | null;
  tracking_number: string | null;
  order_items: { book_title: string | null; book_qty: number }[];
};

// "หนังสือของฉัน": the student's paid book orders with delivery progress and
// tracking number. Reads the student's own orders only (RLS). Renders nothing
// for students who never ordered a book.
export function MyBookDeliveries({ userId }: { userId: string }) {
  const [rows, setRows] = useState<Delivery[] | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("orders")
        .select("id, paid_at, shipping_status, tracking_number, order_items(book_title, book_qty)")
        .eq("user_id", userId)
        .eq("status", "paid")
        .not("shipping_address", "is", null)
        .order("paid_at", { ascending: false })
        .limit(20);
      if (active) setRows((data ?? []) as Delivery[]);
    })();
    return () => {
      active = false;
    };
  }, [userId, reload]);

  if (!rows || rows.length === 0) return null;

  return (
    <section aria-labelledby="my-books-heading" className="mt-12">
      <h2 id="my-books-heading" className="mb-4 flex items-center gap-2 text-xl font-bold text-night-ink">
        <BookOpen className="h-5 w-5 text-night-accent" />
        หนังสือของฉัน
      </h2>
      <ul className="grid gap-4 lg:grid-cols-2">
        {rows.map((o) => {
          const books = o.order_items.filter((i) => i.book_qty > 0);
          return (
            <li key={o.id} className="rounded-3xl border border-white/80 bg-white/90 p-5 shadow-sm backdrop-blur-md">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 line-clamp-2">
                    {books.map((b) => (b.book_qty > 1 ? `${b.book_title} × ${b.book_qty}` : b.book_title)).join(", ")}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-slate-500">{orderRef(o.id)}</p>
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
              {o.shipping_status === "shipping" && (
                <ConfirmDeliveryButton orderId={o.id} onConfirmed={() => setReload((r) => r + 1)} />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
