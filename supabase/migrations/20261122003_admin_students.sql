-- Migration: Admin student list (server-side search, sort, pagination)
-- Created: 2026-11-22
-- Additive only. Requires 20261122002_coins.sql (reads user_coins).
--
-- admin_list_students returns one page of non-admin accounts with their
-- purchased-course count, completed-lesson count (lesson_progress.completed,
-- the same rule "คอร์สของฉัน" uses) and coin balance, plus the total match
-- count for pagination. Service role only: called by /api/admin/students
-- after the route has verified profiles.is_admin.

create or replace function public.admin_list_students(
  p_search text default null,
  p_sort   text default 'created_at',
  p_desc   boolean default true,
  p_limit  integer default 20,
  p_offset integer default 0
)
returns table (
  user_id uuid,
  full_name text,
  email text,
  created_at timestamptz,
  courses_count bigint,
  completed_lessons bigint,
  coins integer,
  total_count bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with needle as (
    -- escape LIKE wildcards so a search for "50%" is literal
    select '%' || replace(replace(replace(btrim(coalesce(p_search, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pat,
           btrim(coalesce(p_search, '')) = '' as is_empty
  ),
  base as (
    select
      p.id as user_id,
      p.full_name,
      p.email,
      p.created_at,
      (select count(*) from user_courses uc where uc.user_id = p.id) as courses_count,
      (select count(*) from lesson_progress lp where lp.user_id = p.id and lp.completed) as completed_lessons,
      coalesce((select c.balance from user_coins c where c.user_id = p.id), 0) as coins
    from profiles p, needle n
    where not p.is_admin
      and (n.is_empty or p.full_name ilike n.pat or p.email ilike n.pat)
  )
  select b.*, count(*) over () as total_count
  from base b
  order by
    case when p_sort = 'name'      and not p_desc then lower(b.full_name) end asc  nulls last,
    case when p_sort = 'name'      and p_desc     then lower(b.full_name) end desc nulls last,
    case when p_sort = 'email'     and not p_desc then lower(b.email) end asc  nulls last,
    case when p_sort = 'email'     and p_desc     then lower(b.email) end desc nulls last,
    case when p_sort = 'courses'   and not p_desc then b.courses_count end asc,
    case when p_sort = 'courses'   and p_desc     then b.courses_count end desc,
    case when p_sort = 'completed' and not p_desc then b.completed_lessons end asc,
    case when p_sort = 'completed' and p_desc     then b.completed_lessons end desc,
    case when p_sort = 'coins'     and not p_desc then b.coins end asc,
    case when p_sort = 'coins'     and p_desc     then b.coins end desc,
    case when not p_desc then b.created_at end asc,
    b.created_at desc,
    b.user_id
  limit least(greatest(coalesce(p_limit, 20), 1), 500)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

revoke execute on function public.admin_list_students(text, text, boolean, integer, integer)
  from anon, authenticated, public;
grant execute on function public.admin_list_students(text, text, boolean, integer, integer)
  to service_role;

-- ROLLBACK:
-- drop function if exists public.admin_list_students(text, text, boolean, integer, integer);
