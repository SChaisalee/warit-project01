"use client";

import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { BOOK_COLUMNS, type CourseBook } from "./books";

// Books on sale for the given courses, keyed by course id. Read fresh in the
// browser (RLS only exposes available books) so a price an admin just changed
// shows up immediately; the server re-prices everything at checkout anyway.
export function useBooks(courseIds: number[]): {
  books: Map<number, CourseBook>;
  loading: boolean;
} {
  const key = [...new Set(courseIds)].sort((a, b) => a - b).join(",");
  const [state, setState] = useState<{ key: string; books: Map<number, CourseBook> } | null>(null);

  useEffect(() => {
    if (!key) return;
    let active = true;
    (async () => {
      const ids = key.split(",").map(Number);
      const { data } = await supabase.from("course_books").select(BOOK_COLUMNS).in("course_id", ids);
      if (!active) return;
      const map = new Map<number, CourseBook>();
      for (const b of (data ?? []) as CourseBook[]) if (b.is_available) map.set(b.course_id, b);
      setState({ key, books: map });
    })();
    return () => {
      active = false;
    };
  }, [key]);

  if (!key) return { books: new Map(), loading: false };
  return state?.key === key ? { books: state.books, loading: false } : { books: new Map(), loading: true };
}
