-- Admin charts: paid revenue and new students per day (p_days = 7/30/90) or
-- per month (p_days null = everything), in Bangkok time, plus purchases per
-- course split by "with the book set" vs "course only". Same rules as
-- admin_overview: revenue = PAID orders only; students = non-admin profiles.
-- Service role only (called from /api/admin/charts after the admin check).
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
      count(*) filter (where coalesce(oi.book_qty, 0) > 0) as with_book,
      count(*) filter (where coalesce(oi.book_qty, 0) = 0) as course_only,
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
        'amount', amount) order by with_book + course_only desc, amount desc)
      from by_course), '[]'::jsonb)
  );
$$;

revoke all on function public.admin_charts(integer) from public, anon, authenticated;
grant execute on function public.admin_charts(integer) to service_role;
