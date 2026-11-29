-- Migration: Book add-on for courses + shipping for book orders
-- Created: 2026-11-22
-- Additive only: new tables/columns/functions. Safe to apply while the
-- previous app version is live (it never reads or writes the new columns).
--
-- * course_books           admin-managed book offered alongside a course
-- * order_items.book_*     per-course book choice, priced at order time
-- * orders.shipping_*      address snapshot + delivery status for book orders
-- * shipping_status_history  audit trail of delivery status changes
-- * user_shipping_addresses  last address a student used (prefills checkout)
-- * fulfill_paid_order     now also marks a paid book order "pending" delivery
-- * admin_set_shipping_status  atomic status change + history row

-- ---------------------------------------------------------------------------
-- Books
-- ---------------------------------------------------------------------------
-- course_id has no FK: static catalog courses (1-10) live in code, not in
-- public.courses, and must be able to carry a book too.
create table if not exists public.course_books (
  course_id   integer primary key check (course_id > 0),
  title       text not null check (char_length(title) between 1 and 200),
  description text not null default '' check (char_length(description) <= 1000),
  cover_url   text check (cover_url is null or char_length(cover_url) <= 1000),
  price       integer not null check (price between 0 and 100000), -- baht, shipping included
  is_available boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.course_books enable row level security;

-- Anyone may see a book that is on sale; drafts stay hidden. Writes go
-- through admin API routes with the service role only.
drop policy if exists "Public reads available books" on public.course_books;
create policy "Public reads available books" on public.course_books
  for select to anon, authenticated
  using (is_available);

revoke all on public.course_books from anon, authenticated;
grant select on public.course_books to anon, authenticated;
grant all on public.course_books to service_role;

drop trigger if exists course_books_set_updated_at on public.course_books;
create trigger course_books_set_updated_at
  before update on public.course_books
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Order lines: book choice per course, priced server-side at order time
-- ---------------------------------------------------------------------------
alter table public.order_items
  add column if not exists book_title text,
  add column if not exists book_price integer not null default 0,  -- satang per copy
  add column if not exists book_qty   integer not null default 0;

alter table public.order_items drop constraint if exists order_items_book_check;
alter table public.order_items add constraint order_items_book_check check (
  book_price >= 0
  and book_qty between 0 and 10
  and (book_qty = 0 or book_title is not null)
);

-- ---------------------------------------------------------------------------
-- Orders: shipping snapshot + delivery status
-- ---------------------------------------------------------------------------
alter table public.orders
  add column if not exists shipping_address    jsonb,
  add column if not exists shipping_status     text,
  add column if not exists shipping_updated_at timestamptz;

alter table public.orders drop constraint if exists orders_shipping_status_check;
alter table public.orders add constraint orders_shipping_status_check check (
  shipping_status is null
  or shipping_status in ('pending', 'shipping', 'delivered', 'cancelled')
);

-- A delivery status only makes sense for an order that has an address.
alter table public.orders drop constraint if exists orders_shipping_consistency_check;
alter table public.orders add constraint orders_shipping_consistency_check check (
  shipping_status is null or shipping_address is not null
);

create index if not exists idx_orders_shipping
  on public.orders (shipping_status, created_at desc)
  where shipping_address is not null;

-- ---------------------------------------------------------------------------
-- Delivery status audit trail (admin only)
-- ---------------------------------------------------------------------------
create table if not exists public.shipping_status_history (
  id          bigint generated always as identity primary key,
  order_id    uuid not null references public.orders(id) on delete cascade,
  from_status text,
  to_status   text not null check (to_status in ('pending', 'shipping', 'delivered', 'cancelled')),
  changed_by  uuid references auth.users(id) on delete set null,
  note        text check (note is null or char_length(note) <= 500),
  created_at  timestamptz not null default now()
);

create index if not exists idx_shipping_history_order
  on public.shipping_status_history (order_id, created_at desc);

-- RLS on with no policies: only the service role (admin API) can touch it.
alter table public.shipping_status_history enable row level security;
revoke all on public.shipping_status_history from anon, authenticated;
grant all on public.shipping_status_history to service_role;

-- ---------------------------------------------------------------------------
-- Last-used address, to prefill the next checkout. Written only by the
-- server after it validates the address; students can read their own.
-- ---------------------------------------------------------------------------
create table if not exists public.user_shipping_addresses (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  address    jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.user_shipping_addresses enable row level security;

drop policy if exists "Users read own saved address" on public.user_shipping_addresses;
create policy "Users read own saved address" on public.user_shipping_addresses
  for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.user_shipping_addresses from anon, authenticated;
grant select on public.user_shipping_addresses to authenticated;
grant all on public.user_shipping_addresses to service_role;

-- ---------------------------------------------------------------------------
-- Fulfillment: same signature and behaviour as before, plus a paid order that
-- carries books enters the delivery queue as "pending" (once).
-- ---------------------------------------------------------------------------
create or replace function public.fulfill_paid_order(p_order_id uuid)
returns table (
  course_id integer,
  course_title text,
  price integer,
  order_user_id uuid,
  was_already_paid boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_was_paid boolean;
begin
  select o.user_id, (o.status = 'paid')
    into v_user_id, v_was_paid
  from orders o
  where o.id = p_order_id
  for update;

  if v_user_id is null then
    raise exception 'order_not_found';
  end if;

  insert into user_courses (user_id, course_id, order_id)
  select v_user_id, oi.course_id, p_order_id
  from order_items oi
  where oi.order_id = p_order_id
  on conflict (user_id, course_id) do nothing;  -- ambiguous (42702): fixed in 20261122005

  update orders
  set status = 'paid',
      paid_at = coalesce(paid_at, now()),
      shipping_status = case
        when shipping_address is not null and shipping_status is null then 'pending'
        else shipping_status
      end,
      shipping_updated_at = case
        when shipping_address is not null and shipping_status is null then now()
        else shipping_updated_at
      end,
      updated_at = now()
  where id = p_order_id;

  return query
  select oi.course_id, oi.course_title, oi.price, v_user_id, v_was_paid
  from order_items oi
  where oi.order_id = p_order_id;
end;
$$;

revoke execute on function public.fulfill_paid_order(uuid) from anon, authenticated, public;
grant execute on function public.fulfill_paid_order(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Admin: change delivery status and record it, in one transaction.
-- Only paid orders with an address can be shipped. Returns the new status.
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
begin
  if p_status not in ('pending', 'shipping', 'delivered', 'cancelled') then
    raise exception 'invalid_status';
  end if;

  select o.shipping_status, o.shipping_address is not null, o.status = 'paid'
    into v_old, v_has_address, v_paid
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

-- ROLLBACK:
-- drop function if exists public.admin_set_shipping_status(uuid, text, uuid, text);
-- (restore fulfill_paid_order from 20260606003_atomic_order_fulfillment.sql)
-- drop table if exists public.user_shipping_addresses;
-- drop table if exists public.shipping_status_history;
-- drop index if exists public.idx_orders_shipping;
-- alter table public.orders drop constraint if exists orders_shipping_consistency_check,
--   drop constraint if exists orders_shipping_status_check,
--   drop column if exists shipping_updated_at, drop column if exists shipping_status,
--   drop column if exists shipping_address;
-- alter table public.order_items drop constraint if exists order_items_book_check,
--   drop column if exists book_qty, drop column if exists book_price, drop column if exists book_title;
-- drop table if exists public.course_books;
