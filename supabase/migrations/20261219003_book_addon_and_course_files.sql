-- 1) Book bought later: a student who already owns a course can order its
--    printed book on its own. That order line is marked book_only and carries
--    no course price (the course was paid for in an earlier order).
alter table public.order_items
  add column if not exists book_only boolean not null default false;

alter table public.order_items drop constraint if exists order_items_book_only_check;
alter table public.order_items add constraint order_items_book_only_check check (
  not book_only or (price = 0 and book_qty > 0)
);

-- 2) Study files (PDF) per course, stored in R2 under course-<id>/files/.
--    course_id covers both static (id < 100) and DB courses, so no FK.
--    RLS with no policies + no anon/authenticated grants: only the
--    service-role /api/course-files and /api/admin/course-files routes touch
--    it, after checking that the caller owns the course (or is admin).
create table if not exists public.course_files (
  id          uuid primary key default gen_random_uuid(),
  course_id   integer not null,
  title       text not null check (char_length(title) between 1 and 120),
  file_name   text not null check (char_length(file_name) between 1 and 200),
  storage_key text not null unique,
  size_bytes  bigint not null check (size_bytes > 0 and size_bytes <= 52428800),
  sort_index  integer not null default 0,
  created_at  timestamptz not null default now(),
  created_by  uuid references auth.users(id) on delete set null
);

create index if not exists idx_course_files_course
  on public.course_files (course_id, sort_index, created_at);

alter table public.course_files enable row level security;
revoke all on public.course_files from anon, authenticated;
grant select, insert, update, delete on public.course_files to service_role;

-- 3) admin_charts: book-only lines are counted on their own ("bookLater"),
--    not as a second course purchase. Otherwise identical to 20261219002.
create or replace function public.admin_charts(p_days integer default 30)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $$
  with
  params as (
    select
      case when p_days is null then 'month' else 'day' end as unit,
      case
        when p_days is null then
          date_trunc('month', least(
            coalesce((select min(paid_at) from orders where status = 'paid'), now()),
            coalesce((select min(created_at) from profiles where not is_admin), now())
          ) at time zone 'Asia/Bangkok')
        else date_trunc('day', now() at time zone 'Asia/Bangkok') - make_interval(days => p_days - 1)
      end as start_local,
      date_trunc(case when p_days is null then 'month' else 'day' end, now() at time zone 'Asia/Bangkok') as end_local
  ),
  buckets as (
    select generate_series(p.start_local, p.end_local,
             case when p.unit = 'month' then interval '1 month' else interval '1 day' end) as b
    from params p
  ),
  paid as (
    select o.id, o.total_amount, date_trunc(p.unit, o.paid_at at time zone 'Asia/Bangkok') as b
    from orders o, params p
    where o.status = 'paid' and o.paid_at is not null
      and o.paid_at at time zone 'Asia/Bangkok' >= p.start_local
  ),
  signups as (
    select date_trunc(p.unit, pr.created_at at time zone 'Asia/Bangkok') as b
    from profiles pr, params p
    where not pr.is_admin and pr.created_at at time zone 'Asia/Bangkok' >= p.start_local
  ),
  series as (
    select
      bk.b,
      coalesce((select sum(total_amount) from paid where paid.b = bk.b), 0) as revenue,
      (select count(*) from paid where paid.b = bk.b) as orders,
      (select count(*) from signups where signups.b = bk.b) as students
    from buckets bk
  ),
  by_course as (
    select
      oi.course_id,
      max(oi.course_title) as title,
      count(*) filter (where not oi.book_only and coalesce(oi.book_qty, 0) > 0) as with_book,
      count(*) filter (where not oi.book_only and coalesce(oi.book_qty, 0) = 0) as course_only,
      count(*) filter (where oi.book_only) as book_later,
      sum(oi.price + coalesce(oi.book_price, 0) * coalesce(oi.book_qty, 0)) as amount
    from order_items oi
    join paid on paid.id = oi.order_id
    group by oi.course_id
  )
  select jsonb_build_object(
    'unit', (select unit from params),
    'series', coalesce((
      select jsonb_agg(jsonb_build_object(
        'date', to_char(b, 'YYYY-MM-DD'),
        'revenue', revenue,
        'orders', orders,
        'students', students) order by b)
      from series), '[]'::jsonb),
    'courses', coalesce((
      select jsonb_agg(jsonb_build_object(
        'courseId', course_id,
        'title', title,
        'withBook', with_book,
        'courseOnly', course_only,
        'bookLater', book_later,
        'amount', amount) order by with_book + course_only desc, book_later desc, amount desc)
      from by_course), '[]'::jsonb)
  );
$$;

revoke all on function public.admin_charts(integer) from public, anon, authenticated;
grant execute on function public.admin_charts(integer) to service_role;

-- 4) admin_list_orders: label book-only lines "หนังสือ: <course>" in the
--    order list, so a book order isn't read as a course sold at book price.
--    Patches only that expression of the live function (20261129001).
do $do$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'admin_list_orders';
  if d is null or position('string_agg(oi.course_title, '', '' order by oi.course_title)' in d) = 0 then
    raise exception 'admin_list_orders: pattern not found';
  end if;
  d := replace(d,
    'string_agg(oi.course_title, '', '' order by oi.course_title)',
    'string_agg(case when oi.book_only then ''หนังสือ: '' || oi.course_title else oi.course_title end, '', '' order by oi.course_title)');
  execute d;
end
$do$;
