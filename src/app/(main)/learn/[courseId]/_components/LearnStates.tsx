import Link from "next/link";
import { type ReactNode } from "react";
import { Lock, ArrowLeft, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export function NotOwnedState({
  courseId,
  title,
}: {
  courseId: number;
  title: string;
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
      <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-white/80 shadow-xl shadow-slate-900/5 p-8 sm:p-12 text-center">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-amber-100 flex items-center justify-center mb-5">
          <Lock className="h-8 w-8 text-amber-700" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900 mb-3">
          คุณยังไม่มีคอร์สนี้
        </h1>
        <p className="text-slate-600 mb-1">
          คอร์ส <strong>{title}</strong>
        </p>
        <p className="text-slate-600 mb-8">
          ซื้อคอร์สนี้เพื่อปลดล็อกการเข้าถึงเนื้อหาทั้งหมด
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button
            render={<Link href={`/courses/${courseId}`} />}
            nativeButton={false}
            className="bg-brand-700 hover:bg-brand-800 text-white"
          >
            <Sparkles className="h-4 w-4 mr-1.5" />
            ดูรายละเอียดและซื้อคอร์ส
          </Button>
          <Button
            render={<Link href="/my-courses" />}
            nativeButton={false}
            variant="outline"
            className="border-brand-200 text-brand-700 hover:bg-brand-50"
          >
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            คอร์สของฉัน
          </Button>
        </div>
      </div>
    </div>
  );
}

export function NotFoundState({
  title,
  message,
  children,
}: {
  title: string;
  message: string;
  children?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24 text-center">
      <h1 className="text-2xl font-bold text-night-ink mb-3">{title}</h1>
      <p className="text-night-body mb-8">{message}</p>
      {children}
      <Button
        render={<Link href="/courses" />}
        nativeButton={false}
        className="bg-brand-700 hover:bg-brand-800 text-white"
      >
        ดูคอร์สทั้งหมด
      </Button>
    </div>
  );
}
