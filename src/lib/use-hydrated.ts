"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

// False during the server render and hydration, true once running in the
// browser. Replaces the `useEffect(() => setMounted(true), [])` pattern.
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
}

// Reads a browser-only value (URL, storage) without a hydration mismatch:
// `serverValue` during the server render and hydration, `read()` after.
// `read` must return a primitive (or the same object) each call.
export function useClientValue<T>(read: () => T, serverValue: T): T {
  return useSyncExternalStore(noopSubscribe, read, () => serverValue);
}
