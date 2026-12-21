"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import { supabase, type Profile } from "./supabase";

type AuthState = {
  user: User | null;
  profile: Profile | null;
  ownedCourseIds: Set<number>;
  // True until the initial getSession() resolves (user identity is known).
  // Once false, `user` is the source of truth (null = logged out).
  authLoading: boolean;
  // True while profile + entitlements are being fetched. Independent so
  // navbar can render the logged-in state without waiting for the data tier.
  entitlementsLoading: boolean;
  refresh: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

async function fetchUserData(userId: string): Promise<{
  profile: Profile | null;
  ownedCourseIds: Set<number>;
}> {
  const [profileResult, entitlementsResult] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).single(),
    supabase.from("user_courses").select("course_id").eq("user_id", userId),
  ]);
  return {
    profile: (profileResult.data as Profile) ?? null,
    ownedCourseIds: new Set(
      (entitlementsResult.data ?? []).map((r) => r.course_id as number)
    ),
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ownedCourseIds, setOwnedCourseIds] = useState<Set<number>>(new Set());
  const [authLoading, setAuthLoading] = useState(true);
  const [entitlementsLoading, setEntitlementsLoading] = useState(true);

  const userIdRef = useRef<string | null>(null);
  // When profile + entitlements were last read (for the tab-return refresh).
  const lastFetchRef = useRef(0);

  const loadFor = useCallback(async (nextUser: User | null) => {
    if (!nextUser) {
      setUser(null);
      setProfile(null);
      setOwnedCourseIds(new Set());
      userIdRef.current = null;
      setAuthLoading(false);
      setEntitlementsLoading(false);
      return;
    }

    const prevUserId = userIdRef.current;
    userIdRef.current = nextUser.id;
    // supabase-js re-announces the session (SIGNED_IN / TOKEN_REFRESHED) when
    // the tab regains focus. Keep the same object for the same, unchanged
    // user, so effects keyed on `user` don't re-run — on the learn page that
    // re-signed the video link and restarted the clip.
    setUser((prev) =>
      prev && prev.id === nextUser.id && prev.updated_at === nextUser.updated_at && prev.email === nextUser.email
        ? prev
        : nextUser
    );
    // Release the auth gate immediately so navbar / route guards stop showing
    // the "logged out" UI while we go fetch profile + entitlements.
    setAuthLoading(false);

    // If we're still on the same user (e.g. token refresh), keep showing
    // the cached profile/entitlements — no flicker.
    if (prevUserId === nextUser.id) return;

    setEntitlementsLoading(true);
    lastFetchRef.current = Date.now();
    const { profile: p, ownedCourseIds: ids } = await fetchUserData(
      nextUser.id
    );
    // Guard against race: user may have changed during fetch
    if (userIdRef.current !== nextUser.id) return;
    setProfile(p);
    setOwnedCourseIds(ids);
    setEntitlementsLoading(false);
  }, []);

  const refresh = useCallback(async () => {
    const uid = userIdRef.current;
    if (!uid) return;
    lastFetchRef.current = Date.now();
    const { profile: p, ownedCourseIds: ids } = await fetchUserData(uid);
    if (userIdRef.current !== uid) return;
    setProfile(p);
    setOwnedCourseIds(ids);
  }, []);

  useEffect(() => {
    let active = true;

    // onAuthStateChange fires INITIAL_SESSION on subscribe, so it covers
    // both the initial load and subsequent login/logout events.
    //
    // The callback must not await other Supabase calls: it runs while
    // supabase-js holds its auth lock, and loadFor() queries profiles /
    // user_courses, which wait for that same lock -> deadlock (every later
    // request, e.g. the admin page's checks, hangs forever). It fires more
    // often with several tabs open, which is when the hang showed up. So the
    // work is dispatched right after the callback returns, as the library
    // docs recommend; timeouts run in order and loadFor() ignores stale users.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setTimeout(() => {
        if (!active) return;
        void loadFor(nextUser);
      }, 0);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadFor]);

  // Entitlements granted server-side (the Stripe webhook) reach this tab two
  // ways: the checkout page calls refresh() the moment its order turns paid,
  // and any tab re-reads them when the student comes back to it (at most once
  // a minute). This replaced an always-open Realtime channel per logged-in
  // tab, which counted against the free plan's 200 concurrent connections.
  useEffect(() => {
    if (!user) return;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastFetchRef.current < 60_000) return;
      void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [user, refresh]);

  const value = useMemo<AuthState>(
    () => ({
      user,
      profile,
      ownedCourseIds,
      authLoading,
      entitlementsLoading,
      refresh,
    }),
    [user, profile, ownedCourseIds, authLoading, entitlementsLoading, refresh]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// Fallback for components rendered outside provider (e.g. (auth) routes).
const FALLBACK: AuthState = {
  user: null,
  profile: null,
  ownedCourseIds: new Set(),
  authLoading: false,
  entitlementsLoading: false,
  refresh: async () => {},
};

export function useAuth(): AuthState {
  return useContext(Ctx) ?? FALLBACK;
}

// One letter for the avatar: the first letter of the name. Thai leading
// vowels (เ แ โ ใ ไ) are written before the consonant they follow, so they
// are skipped: "ไพลิน" -> "พ", "เมย์" -> "ม", "Somchai" -> "S".
export function getInitials(name: string | null | undefined): string {
  const letter = (name ?? "").match(/[^\s\u0E40-\u0E44\P{L}]/u)?.[0];
  return letter ? letter.toUpperCase() : "?";
}
