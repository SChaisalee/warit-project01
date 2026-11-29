import Link from "next/link";

// ATLAS coin: a gold piece with a milled rim and a small globe (meridian +
// equator) struck in the middle, lit from the top-left like the rest of the
// illustrations. Decorative — always paired with a visible amount.
export function CoinIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12.6" r="10" fill="var(--color-gold-700)" />
      <circle cx="12" cy="12" r="10" fill="var(--color-gold-400)" />
      <circle cx="12" cy="12" r="7.6" fill="var(--color-gold-300)" stroke="var(--color-gold-600)" strokeWidth="0.8" />
      <circle cx="12" cy="12" r="4.4" fill="none" stroke="var(--color-gold-700)" strokeWidth="1.2" />
      <ellipse cx="12" cy="12" rx="1.9" ry="4.4" fill="none" stroke="var(--color-gold-700)" strokeWidth="1" />
      <path d="M7.6 12 H16.4" stroke="var(--color-gold-700)" strokeWidth="1" />
      <path d="M6.2 8.6 A7.6 7.6 0 0 1 10.4 4.6" stroke="#FFFFFF" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

export function formatCoins(n: number): string {
  return n.toLocaleString("th-TH");
}

// Compact balance chip (navbar, page headers). Links to the rewards shop.
export function CoinBadge({
  balance,
  href = "/rewards",
  className = "",
}: {
  balance: number | null;
  href?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={balance === null ? "เหรียญของฉัน" : `เหรียญของฉัน ${formatCoins(balance)} เหรียญ`}
      className={`inline-flex h-11 items-center gap-1.5 rounded-full border border-gold-300 bg-gold-100/90 pl-1.5 pr-3 text-sm font-semibold text-gold-900 shadow-sm transition-colors hover:bg-gold-200 ${className}`}
    >
      <CoinIcon className="h-7 w-7" />
      {balance === null ? (
        <span className="h-3.5 w-6 animate-pulse rounded bg-gold-300/70" />
      ) : (
        <span className="tabular-nums">{formatCoins(balance)}</span>
      )}
    </Link>
  );
}
