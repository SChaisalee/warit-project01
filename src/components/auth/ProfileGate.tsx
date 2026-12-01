"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { hasNameParts } from "@/lib/person-name";

export const COMPLETE_PROFILE_PATH = "/complete-profile";

// Pages a signed-in student can still open before finishing their profile:
// the form itself, the legal pages it links to, and a QR payment that may
// already be in progress.
const OPEN_PREFIXES = [COMPLETE_PROFILE_PATH, "/terms", "/privacy", "/checkout/"];

// Sends a signed-in account without a first + last name (every Google sign-up,
// and accounts made before names were split) to /complete-profile once. The
// checkout API enforces the same rule server-side.
export function ProfileGate() {
  const { user, profile, entitlementsLoading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!user || entitlementsLoading || !profile) return;
    if (hasNameParts(profile)) return;
    if (OPEN_PREFIXES.some((p) => pathname === p || pathname.startsWith(p))) return;
    const next = `${pathname}${window.location.search}`;
    router.replace(`${COMPLETE_PROFILE_PATH}?next=${encodeURIComponent(next)}`);
  }, [user, profile, entitlementsLoading, pathname, router]);

  return null;
}
