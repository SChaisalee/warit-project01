"use client";
// Browser helpers for the exercise pages: authed fetch to our API routes, and
// the course lookup the admin pages share.
import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { courses as catalog, type Course } from "./data";
import { loadCourseById } from "./courses-db";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public data: Record<string, unknown>
  ) {
    super(code);
  }
}

export async function apiFetch<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new ApiError(401, "unauthorized", {});
  const res = await fetch(path, {
    method,
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new ApiError(res.status, String(data.error ?? res.status), data);
  return data as T;
}

/** Static or DB course by id: undefined while loading, null when not found. */
export function useCourse(courseId: number): Course | undefined | null {
  const [course, setCourse] = useState<Course | undefined | null>(() =>
    Number.isFinite(courseId) ? catalog.find((c) => c.id === courseId) : null
  );
  useEffect(() => {
    if (course !== undefined) return;
    let active = true;
    void loadCourseById(catalog, supabase, courseId).then((found) => {
      if (active) setCourse(found);
    });
    return () => {
      active = false;
    };
  }, [course, courseId]);
  return course;
}

export function thaiDateTime(iso: string): string {
  return new Date(iso).toLocaleString("th-TH", {
    day: "numeric",
    month: "short",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  });
}
