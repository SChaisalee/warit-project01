-- fulfill_paid_order has failed on every call since 20260606003: its RETURNS
-- TABLE output column "course_id" collides with the column in
-- `on conflict (user_id, course_id)`, so Postgres raises 42702
-- ("column reference is ambiguous") and the Omise webhook returns 500.
-- Target the primary-key constraint by name instead. Body otherwise identical
-- to 20261122001.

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
  on conflict on constraint user_courses_pkey do nothing;

  update orders o
  set status = 'paid',
      paid_at = coalesce(o.paid_at, now()),
      shipping_status = case
        when o.shipping_address is not null and o.shipping_status is null then 'pending'
        else o.shipping_status
      end,
      shipping_updated_at = case
        when o.shipping_address is not null and o.shipping_status is null then now()
        else o.shipping_updated_at
      end,
      updated_at = now()
  where o.id = p_order_id;

  return query
  select oi.course_id, oi.course_title, oi.price, v_user_id, v_was_paid
  from order_items oi
  where oi.order_id = p_order_id;
end;
$$;

revoke execute on function public.fulfill_paid_order(uuid) from anon, authenticated, public;
grant execute on function public.fulfill_paid_order(uuid) to service_role;
