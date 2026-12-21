-- Migration: per-course "sales open" switch for static-catalog courses
-- Created: 2026-12-22
-- BIO Atlas (id 10) is announced before it goes on sale (15 Jan 2570). While
-- is_open is false its page shows closed_note instead of the buy buttons and
-- /api/checkout refuses it. The admin flips it from /admin/courses/10 via
-- /api/admin/course-sales (service role); everyone may read it.
-- A course with no row here counts as open.

create table if not exists public.course_sales (
  course_id integer primary key,
  is_open boolean not null default false,
  closed_note text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

alter table public.course_sales enable row level security;

drop policy if exists "course_sales readable by everyone" on public.course_sales;
create policy "course_sales readable by everyone"
  on public.course_sales for select
  to anon, authenticated
  using (true);

grant select on public.course_sales to anon, authenticated;
-- Default privileges also hand out truncate/references/trigger; readers need none.
revoke truncate, references, trigger on public.course_sales from anon, authenticated;
grant all on public.course_sales to service_role;

insert into public.course_sales (course_id, is_open, closed_note)
values (10, false, 'เปิดขาย 15 ม.ค. 2570')
on conflict (course_id) do nothing;
