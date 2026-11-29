-- Migration: book delivery in three steps with carrier tracking numbers
-- Created: 2026-11-29. Additive; no existing rows change value.
--
-- Flow for a paid book order (orders.shipping_status):
--   pending  "รอจัดของ"  → packing "จัดของ" → shipping "จัดส่ง" → delivered "สำเร็จ"
--   (cancelled stays available for exceptions)
-- * orders.tracking_number / shipping_carrier: filled from the carrier's
--   result file (Flash) while the order is being packed; moving to
--   "shipping" requires a tracking number. A tracking number belongs to one
--   order only (partial unique index).
-- * course_books.weight_kg (+ optional parcel size) feed the carrier upload
--   file, which requires a weight per parcel.
-- * admin_set_shipping_status accepts 'packing' and enforces the tracking
--   rule; admin_set_shipping_status_many applies one status to many orders.
-- * admin_overview / admin_list_orders count "packing" as still to ship.
--
-- ROLLBACK (only while no order is in 'packing'):
--   restore admin_set_shipping_status, admin_overview, admin_list_orders from
--   20261122001 / 20261122007; drop function admin_set_shipping_status_many;
--   drop index uq_orders_tracking_number; alter table orders drop column
--   tracking_number, drop column shipping_carrier, drop column tracking_updated_at;
--   restore the two status check constraints without 'packing';
--   alter table course_books drop column weight_kg, width_cm, length_cm, height_cm.

-- ---------------------------------------------------------------------------
-- Statuses
-- ---------------------------------------------------------------------------
alter table public.orders drop constraint if exists orders_shipping_status_check;
alter table public.orders add constraint orders_shipping_status_check check (
  shipping_status is null
  or shipping_status in ('pending', 'packing', 'shipping', 'delivered', 'cancelled')
);

alter table public.shipping_status_history drop constraint if exists shipping_status_history_to_status_check;
alter table public.shipping_status_history add constraint shipping_status_history_to_status_check check (
  to_status in ('pending', 'packing', 'shipping', 'delivered', 'cancelled')
);

-- ---------------------------------------------------------------------------
-- Tracking
-- ---------------------------------------------------------------------------
alter table public.orders
  add column if not exists tracking_number     text,
  add column if not exists shipping_carrier    text,
  add column if not exists tracking_updated_at timestamptz;

alter table public.orders drop constraint if exists orders_tracking_number_check;
alter table public.orders add constraint orders_tracking_number_check check (
  tracking_number is null or tracking_number ~ '^[A-Z0-9-]{6,40}$'
);
alter table public.orders drop constraint if exists orders_shipping_carrier_check;
alter table public.orders add constraint orders_shipping_carrier_check check (
  shipping_carrier is null or shipping_carrier in ('flash')
);
alter table public.orders drop constraint if exists orders_tracking_needs_shipping_check;
alter table public.orders add constraint orders_tracking_needs_shipping_check check (
  tracking_number is null or shipping_address is not null
);

create unique index if not exists uq_orders_tracking_number
  on public.orders (tracking_number) where tracking_number is not null;

-- ---------------------------------------------------------------------------
-- Book parcel weight / size for the carrier file
-- ---------------------------------------------------------------------------
alter table public.course_books
  add column if not exists weight_kg numeric(5,2) not null default 0.5,
  add column if not exists width_cm  integer,
  add column if not exists length_cm integer,
  add column if not exists height_cm integer;

alter table public.course_books drop constraint if exists course_books_parcel_check;
alter table public.course_books add constraint course_books_parcel_check check (
  weight_kg > 0 and weight_kg <= 50
  and (width_cm  is null or width_cm  between 1 and 200)
  and (length_cm is null or length_cm between 1 and 200)
  and (height_cm is null or height_cm between 1 and 200)
);

-- ---------------------------------------------------------------------------
-- Status change (single)
-- ---------------------------------------------------------------------------
create or replace function public.admin_set_shipping_status(
  p_order_id uuid,
  p_status text,
  p_admin_id uuid,
  p_note text default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old text;
  v_has_address boolean;
  v_paid boolean;
  v_tracking text;
begin
  if p_status not in ('pending', 'packing', 'shipping', 'delivered', 'cancelled') then
    raise exception 'invalid_status';
  end if;

  select o.shipping_status, o.shipping_address is not null, o.status = 'paid', o.tracking_number
    into v_old, v_has_address, v_paid, v_tracking
  from orders o
  where o.id = p_order_id
  for update;

  if not found then
    raise exception 'order_not_found';
  end if;
  if not v_has_address then
    raise exception 'order_has_no_shipping';
  end if;
  if not v_paid then
    raise exception 'order_not_paid';
  end if;
  if p_status = 'shipping' and v_tracking is null then
    raise exception 'tracking_required';
  end if;

  if v_old is distinct from p_status then
    update orders
    set shipping_status = p_status,
        shipping_updated_at = now(),
        updated_at = now()
    where id = p_order_id;

    insert into shipping_status_history (order_id, from_status, to_status, changed_by, note)
    values (p_order_id, v_old, p_status, p_admin_id, nullif(btrim(coalesce(p_note, '')), ''));
  end if;

  return p_status;
end;
$$;

revoke execute on function public.admin_set_shipping_status(uuid, text, uuid, text) from anon, authenticated, public;
grant execute on function public.admin_set_shipping_status(uuid, text, uuid, text) to service_role;

-- ---------------------------------------------------------------------------
-- Status change (many): each order succeeds or fails on its own.
-- ---------------------------------------------------------------------------
create or replace function public.admin_set_shipping_status_many(
  p_order_ids uuid[],
  p_status text,
  p_admin_id uuid,
  p_note text default null
)
returns table (order_id uuid, ok boolean, error text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if coalesce(array_length(p_order_ids, 1), 0) > 500 then
    raise exception 'too_many_orders';
  end if;
  foreach v_id in array coalesce(p_order_ids, '{}') loop
    begin
      perform admin_set_shipping_status(v_id, p_status, p_admin_id, p_note);
      order_id := v_id; ok := true; error := null;
    exception when others then
      order_id := v_id; ok := false; error := sqlerrm;
    end;
    return next;
  end loop;
end;
$$;

revoke execute on function public.admin_set_shipping_status_many(uuid[], text, uuid, text) from anon, authenticated, public;
grant execute on function public.admin_set_shipping_status_many(uuid[], text, uuid, text) to service_role;

-- ---------------------------------------------------------------------------
-- Overview / order list: "packing" is still waiting to ship.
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
    (select count(*) from orders where status = 'paid' and shipping_status in ('pending', 'packing')),
    (select count(*) from orders where status = 'paid' and shipping_status = 'shipping'),
    (select coalesce(sum(balance), 0) from user_coins);
$$;

revoke execute on function public.admin_overview() from anon, authenticated, public;
grant execute on function public.admin_overview() to service_role;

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
           or p.email ilike n.pat
           or o.tracking_number ilike n.pat)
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
      when 'to_ship' then b.status = 'paid' and b.shipping_status in ('pending', 'packing')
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
