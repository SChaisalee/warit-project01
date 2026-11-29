"use client";

import { supabase } from "./supabase";

// fetch() for /api/admin/* from admin pages: attaches the session's bearer
// token (the routes re-check is_admin on the server every time).
export async function adminFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const headers = new Headers(init.headers);
  if (session) headers.set("Authorization", `Bearer ${session.access_token}`);
  return fetch(path, { ...init, headers, cache: "no-store" });
}

export async function adminJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await adminFetch(path, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error((data as { message?: string }).message || (data as { error?: string }).error || `HTTP ${res.status}`);
    (err as Error & { fields?: unknown }).fields = (data as { fields?: unknown }).fields;
    throw err;
  }
  return data as T;
}

// Downloads a CSV export (the API sets the filename) without putting the
// token in a URL.
export async function downloadCsv(path: string): Promise<void> {
  const res = await adminFetch(path);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const blob = await res.blob();
  const name =
    /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "export.csv";
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
