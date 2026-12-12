import Link from "next/link";
import { THEME } from "@/lib/theme";
import {
  GraduationCap,
  Sparkles,
  ShieldCheck,
  Award,
  ArrowLeft,
} from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      {/* Brand side — pinned to the viewport so the logo and footer stay put
          while a longer form (signup) scrolls. */}
      <div className="relative hidden lg:flex lg:sticky lg:top-0 lg:h-screen lg:self-start flex-col justify-between p-10 overflow-hidden isolate text-brand-900"
        style={{ background: THEME.sky.page }}
      >
        {/* Theme scene (lib/theme.ts) along the bottom, with the explorer
            waving on its path; kept low so it never runs under the copy. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[26%]" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={THEME.loginScene.src}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full select-none object-cover object-bottom"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={THEME.explorer.wave.src}
            alt=""
            draggable={false}
            className="atlas-float absolute bottom-[14%] left-1/2 h-auto w-[9%] -translate-x-1/2 select-none"
          />
        </div>

        <div className="relative">
          <Link href="/" className="flex items-center gap-2 w-fit">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-700 text-white shadow-md shadow-brand-700/20">
              <GraduationCap className="h-5 w-5" />
            </div>
            <span className="text-xl font-semibold">Warit Biology</span>
          </Link>
        </div>

        <div className="relative">
          <h2 className="text-4xl font-bold leading-tight mb-4">
            เข้าใจชีวะ ม.ปลาย
            <br />
            พร้อมพิชิต A-Level
          </h2>
          <p className="text-brand-800 text-lg leading-relaxed mb-10 max-w-md">
            สมัครสมาชิกแล้วเริ่มเรียนชีววิทยากับครูวริศ{" "}
            <span className="whitespace-nowrap">ได้ทุกที่ ทุกเวลา</span>
          </p>

          <div className="space-y-4">
            {[
              { icon: Sparkles, text: "เน้นเข้าใจ ไม่ต้องท่องจำ" },
              { icon: Award, text: "ครบทุกบท ม.4–6 ตามหลักสูตร สสวท." },
              { icon: ShieldCheck, text: "ซื้อครั้งเดียว ดูซ้ำได้ตลอดชีพ" },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/70 backdrop-blur-md border border-white/80 text-brand-700 flex-shrink-0">
                  <item.icon className="h-4 w-4" />
                </div>
                <span className="text-brand-900">{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative text-sm text-white drop-shadow">
          © {new Date().getFullYear()} Warit Biology. สงวนลิขสิทธิ์
        </div>
      </div>

      {/* Form side */}
      <div className="flex flex-col">
        <div className="flex items-center justify-between p-6 lg:p-8">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm text-slate-600 hover:text-brand-700 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            กลับหน้าหลัก
          </Link>
          <Link href="/" className="flex items-center gap-2 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-white">
              <GraduationCap className="h-4 w-4" />
            </div>
            <span className="font-semibold text-slate-900">Warit Biology</span>
          </Link>
        </div>

        <div className="flex-1 flex items-center justify-center p-6 lg:p-8">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </div>
    </div>
  );
}
