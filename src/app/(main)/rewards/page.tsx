"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ChevronRight, Gift, NotebookPen, Ticket, Sparkles, Hourglass, History } from "lucide-react";
import { CoinIcon, formatCoins } from "@/components/coins/Coin";
import { useUser } from "@/lib/use-user";
import { useCoins } from "@/lib/use-coins";

// Reward shop preview. Redemption isn't open yet: nothing on this page can
// spend coins or create a redemption — the cards are labelled examples and
// every button is disabled. Only the balance is real.
const SAMPLE_REWARDS = [
  { icon: Gift, title: "ของที่ระลึก Warit Biology", tint: "from-brand-500 to-brand-800" },
  { icon: NotebookPen, title: "อุปกรณ์การเรียน", tint: "from-emerald-500 to-brand-700" },
  { icon: Ticket, title: "ส่วนลดคอร์สถัดไป", tint: "from-gold-500 to-gold-700" },
  { icon: Sparkles, title: "สิทธิพิเศษสำหรับนักเรียน", tint: "from-sky-500 to-brand-700" },
];

export default function RewardsPage() {
  const router = useRouter();
  const { user, loading: userLoading } = useUser();
  const { balance } = useCoins();

  useEffect(() => {
    if (!userLoading && !user) router.replace("/login?next=/rewards");
  }, [user, userLoading, router]);

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      <div className="border-b border-white/10">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <nav className="flex items-center gap-1.5 text-sm text-night-muted">
            <Link href="/" className="transition-colors hover:text-night-ink">
              หน้าแรก
            </Link>
            <ChevronRight className="h-4 w-4" />
            <span className="font-medium text-night-ink">เหรียญและของรางวัล</span>
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        {/* Header + balance */}
        <section className="grid items-center gap-6 lg:grid-cols-[1fr_auto]">
          <div>
            <h1 className="font-display text-5xl font-bold tracking-wide text-night-ink sm:text-6xl">Coin Rewards</h1>
            <p className="mt-2 text-xl font-semibold text-night-accent">แลกเหรียญเป็นของรางวัล</p>
            <p className="mt-3 max-w-xl leading-relaxed text-night-body">
              เหรียญคือแต้มสะสมระหว่างการเดินทางกับ BIO Atlas เมื่อระบบเปิด คุณจะนำเหรียญมาแลกของรางวัลได้ที่หน้านี้
            </p>
          </div>

          <div className="rounded-3xl border border-white/80 bg-white/90 p-6 shadow-xl shadow-brand-900/5 backdrop-blur-md lg:min-w-80">
            <p className="text-sm font-medium text-slate-600">เหรียญของฉัน</p>
            <div className="mt-2 flex items-center gap-3">
              <CoinIcon className="h-12 w-12" />
              {balance === null ? (
                <span className="h-10 w-20 animate-pulse rounded-lg bg-gold-200/70" aria-label="กำลังโหลด" />
              ) : (
                <span className="text-4xl font-bold tabular-nums text-gold-900">{formatCoins(balance)}</span>
              )}
              <span className="self-end pb-1 text-sm text-slate-600">เหรียญ</span>
            </div>
            <Link
              href="/profile#coins"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:text-brand-900 hover:underline"
            >
              <History className="h-4 w-4" />
              ดูประวัติเหรียญ
            </Link>
          </div>
        </section>

        {/* Coming soon */}
        <section
          aria-labelledby="coming-soon-title"
          className="mt-10 flex flex-col items-start gap-4 rounded-3xl border border-gold-300 bg-gold-50/90 p-6 sm:flex-row sm:items-center"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold-200 text-gold-900">
            <Hourglass className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <p className="font-display text-sm font-bold tracking-[0.25em] text-gold-800">COMING SOON</p>
            <h2 id="coming-soon-title" className="text-lg font-bold text-slate-900">
              ระบบแลกของรางวัลกำลังจะเปิดเร็ว ๆ นี้
            </h2>
            <p className="text-sm text-slate-700">
              ตอนนี้ยังแลกของไม่ได้ และยังไม่มีการหักเหรียญใด ๆ เหรียญที่สะสมไว้จะยังอยู่ครบเมื่อเปิดระบบ
            </p>
          </div>
        </section>

        {/* Sample rewards */}
        <section aria-labelledby="samples-title" className="mt-12">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <h2 id="samples-title" className="text-2xl font-bold text-night-ink">
              ตัวอย่างของรางวัล
            </h2>
            <p className="text-sm text-night-muted">ภาพประกอบเพื่อแสดงแนวทางเท่านั้น ยังไม่ใช่ของที่แลกได้จริง</p>
          </div>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SAMPLE_REWARDS.map(({ icon: Icon, title, tint }) => (
              <li
                key={title}
                className="flex flex-col overflow-hidden rounded-3xl border border-white/80 bg-white/90 shadow-lg shadow-brand-900/5 backdrop-blur-md"
              >
                <div className={`relative flex aspect-[4/3] items-center justify-center bg-gradient-to-br ${tint}`}>
                  <span className="absolute h-24 w-24 rounded-full bg-white/10" aria-hidden="true" />
                  <Icon className="relative h-12 w-12 text-white" strokeWidth={1.6} aria-hidden="true" />
                  <span className="absolute left-3 top-3 rounded-full bg-black/35 px-2.5 py-1 text-xs font-medium text-white">
                    ตัวอย่าง
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-semibold text-slate-900">{title}</h3>
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600">
                    <CoinIcon className="h-4 w-4" />
                    จำนวนเหรียญ: ประกาศเร็ว ๆ นี้
                  </p>
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    className="mt-4 h-11 w-full cursor-not-allowed rounded-xl bg-slate-100 text-sm font-semibold text-slate-500"
                  >
                    เร็ว ๆ นี้
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
