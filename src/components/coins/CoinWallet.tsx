"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, ArrowDownRight, ArrowUpRight, Gift } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/use-user";
import { useCoins } from "@/lib/use-coins";
import { CoinIcon, formatCoins } from "./Coin";

type CoinTx = {
  id: number;
  amount: number;
  kind: string;
  source: string;
  reason: string;
  created_at: string;
};

const KIND_LABEL: Record<string, string> = {
  earn: "ได้รับเหรียญ",
  spend: "ใช้เหรียญ",
  admin_grant: "ได้รับจากผู้สอน",
  admin_deduct: "ปรับลดโดยผู้สอน",
};

// Balance + latest coin history for the signed-in student (read-only).
export function CoinWallet() {
  const { user } = useUser();
  const { balance } = useCoins();
  const [history, setHistory] = useState<CoinTx[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      const { data, error: err } = await supabase
        .from("coin_transactions")
        .select("id, amount, kind, source, reason, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);
      if (!active) return;
      if (err) setError(true);
      else setHistory((data as CoinTx[]) ?? []);
    })();
    return () => {
      active = false;
    };
  }, [user]);

  return (
    <section
      id="coins"
      aria-labelledby="coins-title"
      className="scroll-mt-24 rounded-3xl border border-white/80 bg-white/90 p-6 shadow-sm backdrop-blur-md"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 id="coins-title" className="text-lg font-bold text-slate-900">
          เหรียญสะสม
        </h2>
        <Link href="/rewards" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
          <Gift className="h-4 w-4" />
          ไปหน้าแลกของรางวัล
        </Link>
      </div>

      <div className="flex items-center gap-3 rounded-2xl bg-gold-50 px-4 py-3">
        <CoinIcon className="h-10 w-10" />
        {balance === null ? (
          <span className="h-8 w-16 animate-pulse rounded-lg bg-gold-200/70" aria-label="กำลังโหลด" />
        ) : (
          <span className="text-3xl font-bold tabular-nums text-gold-900">{formatCoins(balance)}</span>
        )}
        <span className="text-sm text-slate-600">เหรียญ</span>
      </div>

      <h3 className="mb-2 mt-5 text-sm font-semibold text-slate-700">ประวัติล่าสุด</h3>
      {error ? (
        <p className="flex items-center gap-2 text-sm text-red-700">
          <AlertCircle className="h-4 w-4" />
          โหลดประวัติเหรียญไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง
        </p>
      ) : history === null ? (
        <div className="space-y-2" aria-label="กำลังโหลด">
          {[0, 1].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      ) : history.length === 0 ? (
        <p className="rounded-xl bg-slate-50 px-4 py-4 text-sm text-slate-600">
          ยังไม่มีประวัติเหรียญ กิจกรรมสะสมเหรียญจะเปิดเร็ว ๆ นี้
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {history.map((tx) => (
            <li key={tx.id} className="flex items-center gap-3 py-2.5 text-sm">
              {tx.amount > 0 ? (
                <ArrowUpRight className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <ArrowDownRight className="h-4 w-4 shrink-0 text-red-600" />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-medium text-slate-900">{KIND_LABEL[tx.kind] ?? tx.kind}</p>
                <p className="truncate text-xs text-slate-500">
                  {tx.reason || tx.source} ·{" "}
                  {new Date(tx.created_at).toLocaleDateString("th-TH", { dateStyle: "medium" })}
                </p>
              </div>
              <span className={`font-semibold tabular-nums ${tx.amount > 0 ? "text-emerald-700" : "text-red-700"}`}>
                {tx.amount > 0 ? "+" : ""}
                {formatCoins(tx.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
