-- Migration: returned parcels, re-sending, delivery photos, address edits
-- Created: 2026-11-29. Additive; no existing rows change value.
--
-- * shipping_status 'returned' ("ตีกลับ"): Flash could not deliver. The admin
--   either re-sends (admin_resend_shipment → back to 'packing', the old
--   tracking number is archived in previous_tracking_numbers) or cancels.
-- * Delivery photo: once the parcel is "จัดส่ง", the student uploads a photo
--   of the received book; the server stores it in the PRIVATE bucket
--   delivery-photos and moves the order to 'delivered'
--   (student_confirm_delivery). Only the service role touches the bucket.
-- * Admin address edits (before shipping) are written by the API with the
--   service role and logged in admin_audit_log; address_edited_at marks them.
--
-- ROLLBACK (only while no order is 'returned'):
--   drop function admin_resend_shipment(uuid, uuid, text);
--   drop function student_confirm_delivery(uuid, uuid, text);
--   restore admin_set_shipping_status from 20261129001 and both status
--   check constraints without 'returned';
--   alter table orders drop column previous_tracking_numbers,
--     drop column delivery_photo_path, drop column delivery_confirmed_at,
--     drop column address_edited_at;
--   delete from storage.buckets where id = 'delivery-photos' (after emptying it).

alter table public.orders drop constraint if exists orders_shipping_status_check;
alter table public.orders add constraint orders_shipping_status_check check (
  shipping_status is null
  or shipping_status in ('pending', 'packing', 'shipping', 'delivered', 'returned', 'cancelled')
);
alter table public.shipping_status_history drop constraint if exists shipping_status_history_to_status_check;
alter table public.shipping_status_history add constraint shipping_status_history_to_status_check check (
  to_status in ('pending', 'packing', 'shipping', 'delivered', 'returned', 'cancelled')
);

alter table public.orders
  add column if not exists previous_tracking_numbers text[] not null default '{}',
  add column if not exists delivery_photo_path   text,
  add column if not exists delivery_confirmed_at timestamptz,
  add column if not exists address_edited_at     timestamptz;

alter table public.orders drop constraint if exists orders_delivery_photo_path_check;
alter table public.orders add constraint orders_delivery_photo_path_check check (
  delivery_photo_path is null or (char_length(delivery_photo_path) <= 200 and delivery_photo_path !~ '\.\.')
);

-- Private bucket: no public URL, no student policies (server uploads, admins
-- view through short-lived signed URLs).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('delivery-photos', 'delivery-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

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
  if p_status not in ('pending', 'packing', 'shipping', 'delivered', 'returned', 'cancelled') then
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
  if p_status = 'returned' and v_old is distinct from 'shipping' and v_old is distinct from 'returned' then
    raise exception 'not_shipped';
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
-- Re-send a returned parcel: archive the old number, back to "จัดของ" so it
-- goes out in the next Flash file and gets a new tracking number.
create or replace function public.admin_resend_shipment(
  p_order_id uuid,
  p_admin_id uuid,
  p_note text default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_tracking text;
begin
  select o.shipping_status, o.tracking_number into v_status, v_tracking
  from orders o where o.id = p_order_id and o.status = 'paid'
  for update;
  if not found then
    raise exception 'order_not_found';
  end if;
  if v_status is distinct from 'returned' then
    raise exception 'not_returned';
  end if;

  update orders
  set previous_tracking_numbers = case
        when v_tracking is null then previous_tracking_numbers
        else array_append(previous_tracking_numbers, v_tracking)
      end,
      tracking_number = null,
      tracking_updated_at = null,
      shipping_status = 'packing',
      shipping_updated_at = now(),
      updated_at = now()
  where id = p_order_id;

  insert into shipping_status_history (order_id, from_status, to_status, changed_by, note)
  values (
    p_order_id, 'returned', 'packing', p_admin_id,
    concat_ws(' · ', 'ส่งใหม่', case when v_tracking is not null then 'เลขเดิม ' || v_tracking end,
              nullif(btrim(coalesce(p_note, '')), ''))
  );
  return 'packing';
end;
$$;

revoke execute on function public.admin_resend_shipment(uuid, uuid, text) from anon, authenticated, public;
grant execute on function public.admin_resend_shipment(uuid, uuid, text) to service_role;

-- ---------------------------------------------------------------------------
-- The student confirms receipt with a photo (already stored by the API).
-- Only the order's owner, only while it is "จัดส่ง".
create or replace function public.student_confirm_delivery(
  p_order_id uuid,
  p_user_id uuid,
  p_photo_path text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_status text;
begin
  if p_photo_path is null or p_photo_path !~ ('^' || p_user_id::text || '/') then
    raise exception 'invalid_photo';
  end if;

  select o.user_id, o.shipping_status into v_owner, v_status
  from orders o where o.id = p_order_id and o.status = 'paid'
  for update;
  if not found or v_owner is distinct from p_user_id then
    raise exception 'order_not_found';
  end if;
  if v_status is distinct from 'shipping' then
    raise exception 'not_shipping';
  end if;

  update orders
  set delivery_photo_path = p_photo_path,
      delivery_confirmed_at = now(),
      shipping_status = 'delivered',
      shipping_updated_at = now(),
      updated_at = now()
  where id = p_order_id;

  insert into shipping_status_history (order_id, from_status, to_status, changed_by, note)
  values (p_order_id, 'shipping', 'delivered', p_user_id, 'นักเรียนยืนยันรับของพร้อมรูป');
  return 'delivered';
end;
$$;

revoke execute on function public.student_confirm_delivery(uuid, uuid, text) from anon, authenticated, public;
grant execute on function public.student_confirm_delivery(uuid, uuid, text) to service_role;
