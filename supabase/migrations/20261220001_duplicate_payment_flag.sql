-- Duplicate payments. Checkout now cancels a student's older unpaid QR for the
-- same course before making a new one, but a saved QR picture might still get
-- paid. When an order is paid for something the student already paid for in
-- another order, the server writes a note here (src/lib/duplicate-payment.ts)
-- and emails the admins; the admin refunds by hand in the Stripe Dashboard.
alter table public.orders add column if not exists duplicate_note text
  check (duplicate_note is null or char_length(duplicate_note) <= 500);

-- Flag the duplicates that already happened: the later order of each pair,
-- naming the first earlier order that paid for the same thing.
with pairs as (
  select distinct on (o.id, oi.course_id, oi.book_only)
         o.id, oi.course_title, oi.book_only, prev.id as prev_id
  from orders o
  join order_items oi on oi.order_id = o.id
  join order_items poi on poi.course_id = oi.course_id
  join orders prev on prev.id = poi.order_id
  where o.status = 'paid'
    and prev.status = 'paid'
    and prev.user_id = o.user_id
    and prev.id <> o.id
    and prev.paid_at < o.paid_at
    and (
      -- the course itself paid twice
      (not oi.book_only and not poi.book_only)
      -- or a book bought later while a book order (not cancelled) already exists
      or (oi.book_only and poi.book_qty > 0 and coalesce(prev.shipping_status, '') <> 'cancelled')
    )
  order by o.id, oi.course_id, oi.book_only, prev.paid_at
),
dup as (
  select id,
         string_agg(case when book_only then 'หนังสือ ' else 'คอร์ส ' end
           || course_title || ' (จ่ายแล้วในออเดอร์ #' || left(prev_id::text, 8) || ')', ', ') as note
  from pairs
  group by id
)
update orders o
set duplicate_note = 'จ่ายซ้ำ: ' || dup.note
from dup
where o.id = dup.id;

-- admin_list_orders returns the note too (return type changes → drop first).
drop function if exists public.admin_list_orders(text, text, timestamptz, timestamptz, integer, integer);

create function public.admin_list_orders(
  p_search text,
  p_filter text,
  p_from timestamptz,
  p_to timestamptz,
  p_limit integer,
  p_offset integer
)
returns table(
  order_id uuid,
  created_at timestamptz,
  paid_at timestamptz,
  status text,
  display_status text,
  total_amount integer,
  user_id uuid,
  full_name text,
  email text,
  item_count bigint,
  course_titles text,
  book_qty bigint,
  shipping_status text,
  duplicate_note text,
  total_count bigint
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
      o.shipping_status,
      o.duplicate_note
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
    (select string_agg(case when oi.book_only then 'หนังสือ: ' || oi.course_title else oi.course_title end, ', ' order by oi.course_title) from order_items oi where oi.order_id = pg.order_id),
    (select coalesce(sum(oi.book_qty), 0) from order_items oi where oi.order_id = pg.order_id),
    pg.shipping_status,
    pg.duplicate_note,
    pg.total_count
  from page pg
  order by pg.created_at desc, pg.order_id;
$$;

revoke all on function public.admin_list_orders(text, text, timestamptz, timestamptz, integer, integer) from public, anon, authenticated;
grant execute on function public.admin_list_orders(text, text, timestamptz, timestamptz, integer, integer) to service_role;
