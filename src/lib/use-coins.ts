"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import { useUser } from "./use-user";

// The signed-in student's coin balance (read-only: RLS lets them select their
// own row, and only the server can change it). A missing row reads as 0.
// Re-read when the tab regains focus, so coins granted elsewhere show up.
export function useCoins(): { balance: number | null; loading: boolean; refresh: () => void } {
  const { user, loading: userLoading } = useUser();
  const [state, setState] = useState<{ userId: string; balance: number } | null>(null);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("user_coins")
        .select("balance")
        .eq("user_id", user.id)
        .maybeSingle();
      if (active) setState({ userId: user.id, balance: (data?.balance as number | undefined) ?? 0 });
    })();
    return () => {
      active = false;
    };
  }, [user, tick]);

  useEffect(() => {
    const onFocus = () => setTick((t) => t + 1);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  if (userLoading || !user) return { balance: null, loading: userLoading, refresh };
  if (state?.userId !== user.id) return { balance: null, loading: true, refresh };
  return { balance: state.balance, loading: false, refresh };
}
