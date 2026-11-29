-- Migration: admin audit log, overview figures, order search
-- Created: 2026-11-22 (audit follow-up). Additive only — no existing data is
-- modified.
--
-- admin_audit_log   append-only record of admin actions that touch personal
--                   data or money: exports, shipping changes, book/course
--                   edits, video deletes. Never stores secrets or tokens.
--                   Service role writes via the API; nobody else can read it.
--                   Retention: keep 1 year, purge older rows by hand
--                   (delete ... where created_at < now() - interval '1 year').
-- admin_overview()  one-row summary for /admin/overview. Revenue = paid
--                   orders only.
-- admin_list_orders server-side order search/filter/paging for /admin/orders.
--
-- ROLLBACK:
--   drop function if exists public.admin_list_orders(text, text, timestamptz, timestamptz, integer, integer);
--   drop function if exists public.admin_overview();
--   drop table if exists public.admin_audit_log;
--   drop index if exists public.idx_orders_created_at;

create table if not exists public.admin_audit_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid references auth.users(id) on delete set null,
  action      text not null check (char_length(action) between 1 and 60),
  target_type text check (target_type is null or char_length(target_type) <= 40),
  target_id   text check (target_id is null or char_length(target_id) <= 100),
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists idx_admin_audit_created on public.admin_audit_log (created_at desc);
create index if not exists idx_admin_audit_actor on public.admin_audit_log (actor_id);

alter table public.admin_audit_log enable row level security;
-- No policies: anon/authenticated can't see or touch it.
revoke all on public.admin_audit_log from anon, authenticated, public;
-- Append-only even for the app's service role.
grant select, insert on public.admin_audit_log to service_role;
revoke update, delete, truncate on public.admin_audit_log from service_role;

-- Listing orders newest first.
create index if not exists idx_orders_created_at on public.orders (created_at desc);

-- ---------------------------------------------------------------------------
create or replace function public.admin_overview()
returns table (
  students_count       bigint,
  published_db_courses bigint,
  orders_total         bigint,
  orders_paid          bigint,
  orders_pending       bigint,
  orders_expired       bigint,
  orders_failed        bigint,
  revenue_paid_satang  bigint,
  revenue_30d_satang   bigint,
  book_orders_paid     bigint,
  books_to_ship        bigint,
  books_in_transit     bigint,
  coins_outstanding    bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    (select count(*) from profiles where not is_admin),
    (select count(*) from courses where is_published),
    (select count(*) from orders),
    (select count(*) from orders where status = 'paid'),
    (select count(*) from orders where status = 'pending' and (expires_at is null or expires_at > now())),
    (select count(*) from orders where status = 'expired' or (status = 'pending' and expires_at <= now())),
    (select count(*) from orders where status in ('failed', 'cancelled')),
    (select coalesce(sum(total_amount), 0) from orders where status = 'paid'),
    (select coalesce(sum(total_amount), 0) from orders where status = 'paid' and paid_at >= now() - interval '30 days'),
    (select count(*) from orders where status = 'paid' and shipping_address is not null),
    (select count(*) from orders where status = 'paid' and shipping_status = 'pending'),
    (select count(*) from orders where status = 'paid' and shipping_status = 'shipping'),
    (select coalesce(sum(balance), 0) from user_coins);
$$;

revoke execute on function public.admin_overview() from anon, authenticated, public;
grant execute on function public.admin_overview() to service_role;

-- ---------------------------------------------------------------------------
-- p_filter: all | pending | paid | expired | failed | books | to_ship | shipped
-- "expired" includes pending orders whose QR has run out but whose expiry
-- webhook never arrived; display_status reports them as expired too.
create or replace function public.admin_list_orders(
  p_search text default null,
  p_filter text default 'all',
  p_from   timestamptz default null,
  p_to     timestamptz default null,
  p_limit  integer default 20,
  p_offset integer default 0
)
returns table (
  order_id       uuid,
  created_at     timestamptz,
  paid_at        timestamptz,
  status         text,
  display_status text,
  total_amount   integer,
  user_id        uuid,
  full_name      text,
  email          text,
  item_count     bigint,
  course_titles  text,
  book_qty       bigint,
  shipping_status text,
  total_count    bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with needle as (
    select '%' || replace(replace(replace(btrim(coalesce(p_search, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pat,
           btrim(coalesce(p_search, '')) = '' as is_empty
  ),
  base as (
    select
      o.id as order_id,
      o.created_at,
      o.paid_at,
      o.status,
      case when o.status = 'pending' and o.expires_at <= now() then 'expired' else o.status end as display_status,
      o.total_amount,
      o.user_id,
      p.full_name,
      p.email,
      o.shipping_address,
      o.shipping_status
    from orders o
    left join profiles p on p.id = o.user_id
    cross join needle n
    where (n.is_empty
           or o.id::text ilike n.pat
           or p.full_name ilike n.pat
           or p.email ilike n.pat)
      and (p_from is null or o.created_at >= p_from)
      and (p_to is null or o.created_at <= p_to)
  ),
  filtered as (
    select b.* from base b
    where case coalesce(p_filter, 'all')
      when 'pending' then b.display_status = 'pending'
      when 'paid'    then b.status = 'paid'
      when 'expired' then b.display_status = 'expired'
      when 'failed'  then b.status in ('failed', 'cancelled')
      when 'books'   then b.shipping_address is not null
      when 'to_ship' then b.status = 'paid' and b.shipping_status = 'pending'
      when 'shipped' then b.status = 'paid' and b.shipping_status in ('shipping', 'delivered')
      else true
    end
  ),
  page as (
    select f.*, count(*) over () as total_count
    from filtered f
    order by f.created_at desc, f.order_id
    limit least(greatest(coalesce(p_limit, 20), 1), 1000)
    offset greatest(coalesce(p_offset, 0), 0)
  )
  select
    pg.order_id, pg.created_at, pg.paid_at, pg.status, pg.display_status,
    pg.total_amount, pg.user_id, pg.full_name, pg.email,
    (select count(*) from order_items oi where oi.order_id = pg.order_id),
    (select string_agg(oi.course_title, ', ' order by oi.course_title) from order_items oi where oi.order_id = pg.order_id),
    (select coalesce(sum(oi.book_qty), 0) from order_items oi where oi.order_id = pg.order_id),
    pg.shipping_status,
    pg.total_count
  from page pg
  order by pg.created_at desc, pg.order_id;
$$;

revoke execute on function public.admin_list_orders(text, text, timestamptz, timestamptz, integer, integer)
  from anon, authenticated, public;
grant execute on function public.admin_list_orders(text, text, timestamptz, timestamptz, integer, integer)
  to service_role;
