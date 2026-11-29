// Server-side helpers for the admin student list (used by the list API and
// its CSV export). Paging, search and sort run in Postgres
// (admin_list_students) so the browser never receives the whole roster.
import type { SupabaseClient } from "@supabase/supabase-js";

export type StudentRow = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  created_at: string;
  courses_count: number;
  completed_lessons: number;
  coins: number;
};

export const STUDENT_SORTS = ["created_at", "name", "email", "courses", "completed", "coins"] as const;
export type StudentSort = (typeof STUDENT_SORTS)[number];

export type StudentQuery = {
  search: string;
  sort: StudentSort;
  desc: boolean;
};

export function parseStudentQuery(params: URLSearchParams): StudentQuery {
  const sortParam = params.get("sort") ?? "created_at";
  return {
    search: (params.get("search") ?? "").trim().slice(0, 100),
    sort: (STUDENT_SORTS as readonly string[]).includes(sortParam) ? (sortParam as StudentSort) : "created_at",
    desc: params.get("dir") !== "asc",
  };
}

export async function listStudents(
  admin: SupabaseClient,
  q: StudentQuery,
  limit: number,
  offset: number
): Promise<{ rows: StudentRow[]; total: number }> {
  const { data, error } = await admin.rpc("admin_list_students", {
    p_search: q.search || null,
    p_sort: q.sort,
    p_desc: q.desc,
    p_limit: limit,
    p_offset: offset,
  });
  if (error) throw error;
  const raw = (data ?? []) as (StudentRow & { total_count: number })[];
  let total = raw[0]?.total_count ?? 0;
  if (raw.length === 0 && offset > 0) {
    // Past the last page: ask for the first row just to learn the total.
    const { data: first } = await admin.rpc("admin_list_students", {
      p_search: q.search || null,
      p_sort: q.sort,
      p_desc: q.desc,
      p_limit: 1,
      p_offset: 0,
    });
    total = ((first ?? []) as { total_count: number }[])[0]?.total_count ?? 0;
  }
  return {
    rows: raw.map((r) => ({
      user_id: r.user_id,
      full_name: r.full_name,
      email: r.email,
      created_at: r.created_at,
      courses_count: Number(r.courses_count),
      completed_lessons: Number(r.completed_lessons),
      coins: r.coins,
    })),
    total: Number(total),
  };
}
