"use client";

import { usePathname } from "next/navigation";

// The learning area (/learn/…) is a full-screen journey map and player, so the
// closing hills and the footer step aside there.
export function HideOnLearn({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/learn/")) return null;
  return <>{children}</>;
}
