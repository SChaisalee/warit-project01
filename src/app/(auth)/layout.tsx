import Link from "next/link";
import { THEME } from "@/lib/theme";
import { SkyClouds, SkyStars } from "@/components/layout/SkyBackdrop";

const WALK = THEME.explorer.walk;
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
    <div className="min-h-screen grid lg:h-screen lg:grid-cols-2 lg:overflow-hidden bg-white">
      {/* Brand side. On desktop the page is exactly one screen and never
          scrolls; only the form column can, on very short screens. */}
      <div className="relative hidden lg:flex lg:h-screen flex-col p-10 overflow-hidden isolate text-night-ink"
        style={{ background: THEME.sky.page }}
      >
        {/* Night sky: stars and drifting clouds over the whole panel (the
            same sky as every page). */}
        <svg
          viewBox="0 0 1600 900"
          preserveAspectRatio="xMidYMin slice"
          className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
          aria-hidden="true"
        >
          <SkyStars rows={900} />
          <SkyClouds />
        </svg>

        <div className="relative">
          <Link href="/" className="flex items-center gap-2 w-fit">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-700 text-white shadow-md shadow-brand-700/20">
              <GraduationCap className="h-5 w-5" />
            </div>
            <span className="text-xl font-semibold">Warit Biology</span>
          </Link>
        </div>

        <div className="relative mt-[clamp(1rem,5vh,3.5rem)]">
          <h2 className="text-4xl font-bold leading-tight mb-4">
            เข้าใจชีวะ ม.ปลาย
            <br />
            พร้อมพิชิต A-Level
          </h2>
          <p className="text-night-body text-lg leading-relaxed mb-8 max-w-md">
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
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/90 backdrop-blur-md border border-white/80 text-brand-700 flex-shrink-0">
                  <item.icon className="h-4 w-4" />
                </div>
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* The forest entrance (lib/theme.ts) fills the space under the copy,
            dimmed for night, with the explorer walking up its path into the
            forest. It grows with that space (container units) so the top 84%
            of the art - trees, mushrooms and the path up to the entrance,
            explorer well above the copyright line - always shows; the rest of
            the foreground is cut off at the panel's bottom edge, and its
            sides fade into the dark. */}
        <div className="pointer-events-none relative -mx-10 -mb-10 mt-2 min-h-0 flex-1 overflow-hidden [container-type:size]" aria-hidden="true">
          <div
            className="absolute left-1/2 top-0 w-[min(110cqw,calc(100cqh/0.84*1440/883))] -translate-x-1/2 [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]"
            style={{ aspectRatio: `${THEME.loginScene.w} / ${THEME.loginScene.h}` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={THEME.loginScene.src}
              alt=""
              draggable={false}
              className="absolute inset-0 h-full w-full select-none [filter:brightness(0.78)_saturate(0.9)]"
            />
            {/* walk cycle: 4 frames side by side, shown one at a time */}
            <div
              className="absolute left-[49%] top-[39%] h-[18%] -translate-x-1/2 overflow-hidden"
              style={{ aspectRatio: `${WALK.frameW} / ${WALK.frameH}` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={WALK.src}
                alt=""
                draggable={false}
                className="theme-walk-fluid h-full max-w-none select-none"
                style={{ width: `${WALK.frames * 100}%` }}
              />
            </div>
          </div>
        </div>

        <div className="absolute bottom-10 left-10 text-sm text-white drop-shadow">
          © {new Date().getFullYear()} Warit Biology. สงวนลิขสิทธิ์
        </div>
      </div>

      {/* Form side */}
      <div className="relative flex flex-col lg:h-screen lg:overflow-y-auto">
        <div className="flex items-center justify-between p-6 lg:absolute lg:inset-x-0 lg:top-0 lg:z-10 lg:p-8">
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

        <div className="flex-1 flex items-center justify-center p-6 lg:px-8 lg:py-16">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </div>
    </div>
  );
}
