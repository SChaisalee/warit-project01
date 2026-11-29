// Shared plumbing for /api/admin/* routes: the server-side is_admin gate,
// CSV download responses, and course-title lookup across the static catalog
// and public.courses.
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { authenticateAdmin, type AdminAuthed } from "./admin-server";
import { courses as staticCourses } from "./data";

// Resolves to the admin context, or to the 401/403 response to return as-is.
export async function requireAdmin(req: Request): Promise<AdminAuthed | NextResponse> {
  const authed = await authenticateAdmin(req);
  if ("error" in authed) {
    return NextResponse.json(
      { error: authed.error },
      { status: authed.error === "unauthorized" ? 401 : 403 }
    );
  }
  return authed;
}

export function csvResponse(filenameStem: string, csv: string): NextResponse {
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filenameStem}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function courseTitles(admin: SupabaseClient, ids: number[]): Promise<Map<number, string>> {
  const titles = new Map<number, string>(staticCourses.map((c) => [c.id, c.title]));
  const dbIds = [...new Set(ids)].filter((id) => !titles.has(id));
  if (dbIds.length > 0) {
    const { data } = await admin.from("courses").select("id, title").in("id", dbIds);
    for (const r of data ?? []) titles.set(r.id as number, r.title as string);
  }
  return titles;
}

// "2026-11-01" → start of that day in Bangkok time, as an ISO string (or null).
export function bangkokDayStart(value: string | null, endOfDay = false): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const t = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00"}+07:00`);
  return Number.isNaN(t.getTime()) ? null : t.toISOString();
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
