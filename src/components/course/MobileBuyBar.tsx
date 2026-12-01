"use client";

import { useEffect, useState } from "react";
import { ShoppingCart } from "lucide-react";
import { useIsCourseOwned } from "@/lib/use-ownership";

// Phone-only bar pinned to the bottom of the course page. It appears once the
// price card (#buy) has scrolled out of view and takes the student back to it,
// where the real buy flow (book choice, address, QR) lives.
export function MobileBuyBar({
  courseId,
  price,
  originalPrice,
  label,
  targetId = "buy",
}: {
  courseId: number;
  price: number;
  originalPrice: number;
  label: string;
  targetId?: string;
}) {
  const { owned, loading } = useIsCourseOwned(courseId);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target) return;
    const io = new IntersectionObserver(([entry]) => setShow(!entry.isIntersecting), { threshold: 0 });
    io.observe(target);
    return () => io.disconnect();
  }, [targetId]);

  if (owned || loading) return null;

  const goToCard = () => {
    document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <>
      {/* keeps the footer from hiding behind the bar */}
      <div className="h-20 lg:hidden" aria-hidden="true" />
      <div
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.25)] backdrop-blur-md transition-transform duration-300 lg:hidden ${
          show ? "translate-y-0" : "pointer-events-none translate-y-full"
        }`}
        aria-hidden={!show}
      >
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold text-slate-900">฿{price.toLocaleString()}</span>
              {originalPrice > price && (
                <span className="text-sm text-slate-400 line-through">฿{originalPrice.toLocaleString()}</span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={goToCard}
            tabIndex={show ? 0 : -1}
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white shadow-lg shadow-brand-700/20 hover:bg-brand-800"
          >
            <ShoppingCart className="h-4 w-4" aria-hidden="true" />
            {label}
          </button>
        </div>
      </div>
    </>
  );
}
