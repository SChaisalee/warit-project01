"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, BookOpen } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import { DeliveryProgress } from "@/components/checkout/DeliveryProgress";
import { isPreorder, PREORDER_TEXT } from "@/lib/preorder";
import { ConfirmDeliveryButton } from "@/components/checkout/ConfirmDeliveryButton";
import { ThemeExplorer } from "@/components/layout/ThemeExplorer";
import { OpenChatCard, useCourseLinks } from "@/components/community/OpenChat";
import { type OrderRow, type OrderItemRow } from "./types";
import { DeliveryAddress } from "./OrderParts";

export function SuccessState({
  order: initialOrder,
  items,
}: {
  order: OrderRow;
  items: OrderItemRow[];
}) {
  // Local copy so a delivery confirmation updates the steps in place.
  const [order, setOrder] = useState<OrderRow>(initialOrder);
  // A book bought later for a course the student already had: nothing new to
  // start learning, so the page points to the book's delivery instead.
  const booksOnly = items.length > 0 && items.every((it) => it.book_only);
  const courseItems = items.filter((it) => !it.book_only);
  const preorderOnly = courseItems.length > 0 && courseItems.every((it) => isPreorder(it.course_id));
  // The course's LINE group: the first thing to do after paying.
  const { chats } = useCourseLinks(
    courseItems.map((it) => it.course_id),
    true
  );
  const chatItems = courseItems.filter((it) => chats[it.course_id]);
  return (
    <div className="min-h-[calc(100vh-4rem)]">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="bg-white/90 backdrop-blur-md rounded-3xl border border-white/80 shadow-xl shadow-emerald-700/10 p-8 sm:p-12 text-center"
          >
            <motion.div
              initial={{ scale: 0, rotate: -45 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", delay: 0.2, duration: 0.6 }}
              className="mx-auto mb-6 w-fit"
            >
              <ThemeExplorer pose="cheer" className="h-32" />
            </motion.div>

            <h1 className="text-3xl sm:text-4xl font-bold text-brand-900 mb-3">
              ชำระเงินสำเร็จ! 🎉
            </h1>
            <p className="text-slate-600 mb-8 text-lg">
              {booksOnly
                ? "เราจะจัดส่งหนังสือให้เร็วที่สุด ติดตามสถานะได้ที่หน้า หนังสือของฉัน"
                : preorderOnly
                  ? PREORDER_TEXT.waiting
                  : "ขอบคุณที่ร่วมเรียนกับเรา คุณสามารถเริ่มเรียนได้ทันที"}
            </p>

            <div className="bg-slate-50 rounded-2xl p-5 mb-6 text-left">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-500 mb-2">
                {booksOnly ? "หนังสือที่สั่ง" : `คอร์สของคุณ (${courseItems.length})`}
              </div>
              <ul className="space-y-2">
                {courseItems.map((it) => (
                  <li
                    key={it.course_id}
                    className="flex items-center gap-2 text-sm text-slate-700"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                    <span className="line-clamp-1">{it.course_title}</span>
                  </li>
                ))}
              </ul>
              {items.some((it) => it.book_qty > 0) && (
                <ul className={courseItems.length > 0 ? "mt-2 space-y-2" : "space-y-2"}>
                  {items
                    .filter((it) => it.book_qty > 0)
                    .map((it) => (
                      <li key={`book-${it.course_id}`} className="flex items-center gap-2 text-sm text-slate-700">
                        <BookOpen className="h-4 w-4 flex-shrink-0 text-brand-600" />
                        <span className="line-clamp-1">{it.book_title}</span>
                      </li>
                    ))}
                </ul>
              )}
              <div className="flex justify-between mt-4 pt-3 border-t border-slate-200 text-sm">
                <span className="text-slate-600">ยอดชำระ</span>
                <span className="font-bold text-slate-900">
                  ฿{(order.total_amount / 100).toLocaleString()}
                </span>
              </div>
            </div>
            {chatItems.length > 0 && (
              <div className="mb-6 space-y-3">
                {chatItems.map((it) => (
                  <OpenChatCard
                    key={it.course_id}
                    url={chats[it.course_id]}
                    courseTitle={chatItems.length > 1 ? it.course_title : undefined}
                  />
                ))}
              </div>
            )}
            {order.shipping_address && (
              <div className="mb-6">
                <div className="mb-3 rounded-2xl border border-brand-100 bg-brand-50/40 p-4">
                  <DeliveryProgress status={order.shipping_status} trackingNumber={order.tracking_number} />
                  {order.shipping_status === "shipping" && (
                    <ConfirmDeliveryButton
                      orderId={order.id}
                      onConfirmed={() => setOrder((o) => ({ ...o, shipping_status: "delivered" }))}
                    />
                  )}
                </div>
                <DeliveryAddress address={order.shipping_address} />
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                render={<Link href={booksOnly ? "/my-courses?tab=books" : "/my-courses"} />}
                nativeButton={false}
                size="lg"
                className="bg-brand-700 hover:bg-brand-800 text-white px-6 h-12"
              >
                {booksOnly ? "ดูหนังสือของฉัน" : preorderOnly ? "ไปที่คอร์สของฉัน" : "เริ่มเรียนเลย"}
              </Button>
              <Button
                render={<Link href="/courses" />}
                nativeButton={false}
                size="lg"
                variant="outline"
                className="border-brand-200 text-brand-700 hover:bg-brand-50 px-6 h-12"
              >
                ดูคอร์สเพิ่ม
              </Button>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
