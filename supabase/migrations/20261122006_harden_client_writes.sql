-- Security hardening that is safe to apply BEFORE the new checkout code is
-- deployed (it accepts exactly what the old /api/checkout writes with the
-- student's own token) and stays as defence in depth after 004.
--
-- Fixes (audit 2026-11-22):
--  C1  Students could UPDATE their own pending order freely: set
--      qr_image_url to any host (then /api/qr sent the Omise SECRET key to
--      it), mark it 'paid', change total_amount / shipping fields.
--  C2  Students could INSERT an order already 'paid' with a shipping address
--      (shows up in the admin shipping queue → free book).
--  C3  Students could add order_items to their pending order after the
--      charge was created → extra courses granted at fulfillment.
--  M1  Students could change profiles.email (admin list / receipt address).
--  M2  Students could write lesson_progress for courses they don't own and
--      for lessons of another course.
--  L1  anon/authenticated held TRUNCATE/TRIGGER/REFERENCES on public tables.
--
-- Rollback: drop the two triggers + functions, re-grant UPDATE on profiles,
-- restore policy users_own_progress to its previous definition (USING/CHECK
-- auth.uid() = user_id). No data is modified by this migration.

-- ---------------------------------------------------------------------------
-- Orders written with a student's token (role authenticated/anon). The
-- service role (new checkout, webhook, admin) is never restricted here.
-- ---------------------------------------------------------------------------
create or replace function public.guard_client_order_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status <> 'pending'
       or new.paid_at is not null
       or new.omise_charge_id is not null
       or new.qr_image_url is not null
       or new.expires_at is not null
       or new.shipping_address is not null
       or new.shipping_status is not null
       or new.shipping_updated_at is not null then
      raise exception 'order_write_not_allowed' using errcode = '42501';
    end if;
    return new;
  end if;

  -- UPDATE: only what the old checkout did — attach the charge once, or mark
  -- its own pending order failed.
  if new.user_id is distinct from old.user_id
     or new.total_amount is distinct from old.total_amount
     or new.currency is distinct from old.currency
     or new.payment_method is distinct from old.payment_method
     or new.paid_at is distinct from old.paid_at
     or new.created_at is distinct from old.created_at
     or new.shipping_address is distinct from old.shipping_address
     or new.shipping_status is distinct from old.shipping_status
     or new.shipping_updated_at is distinct from old.shipping_updated_at
     or (new.status is distinct from old.status and new.status <> 'failed')
     or (new.omise_charge_id is distinct from old.omise_charge_id and old.omise_charge_id is not null)
     or (new.qr_image_url is distinct from old.qr_image_url and old.qr_image_url is not null)
     or (new.expires_at is distinct from old.expires_at and old.expires_at is not null)
     or (new.qr_image_url is not null and new.qr_image_url !~ '^https://api\.omise\.co/') then
    raise exception 'order_write_not_allowed' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_client_order_write on public.orders;
create trigger trg_guard_client_order_write
  before insert or update on public.orders
  for each row execute function public.guard_client_order_write();

-- Items may only be added (by a student token) to a fresh order that has no
-- charge yet — i.e. the old checkout's own step 2, never afterwards.
create or replace function public.guard_client_order_item_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_ok boolean;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  select (o.status = 'pending'
          and o.omise_charge_id is null
          and o.created_at > now() - interval '2 minutes')
    into v_ok
  from public.orders o
  where o.id = new.order_id;
  if not coalesce(v_ok, false) or new.book_qty <> 0 or new.book_price <> 0 then
    raise exception 'order_item_write_not_allowed' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_client_order_item_write on public.order_items;
create trigger trg_guard_client_order_item_write
  before insert or update on public.order_items
  for each row execute function public.guard_client_order_item_write();

revoke execute on function public.guard_client_order_write() from public, anon, authenticated;
revoke execute on function public.guard_client_order_item_write() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- profiles: students may edit only their display name and avatar.
-- ---------------------------------------------------------------------------
revoke update on public.profiles from authenticated, anon;
grant update (full_name, avatar_url) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- lesson_progress: only for a lesson of that course, and only a course the
-- student owns (admins may record progress while previewing).
-- ---------------------------------------------------------------------------
drop policy if exists users_own_progress on public.lesson_progress;
create policy users_read_own_progress on public.lesson_progress
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy users_write_own_progress on public.lesson_progress
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.lessons l
                where l.id = lesson_id and l.course_id = lesson_progress.course_id)
    and (
      exists (select 1 from public.user_courses uc
              where uc.user_id = (select auth.uid()) and uc.course_id = lesson_progress.course_id)
      or exists (select 1 from public.profiles p
                 where p.id = (select auth.uid()) and p.is_admin)
    )
  );
create policy users_update_own_progress on public.lesson_progress
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.lessons l
                where l.id = lesson_id and l.course_id = lesson_progress.course_id)
    and (
      exists (select 1 from public.user_courses uc
              where uc.user_id = (select auth.uid()) and uc.course_id = lesson_progress.course_id)
      or exists (select 1 from public.profiles p
                 where p.id = (select auth.uid()) and p.is_admin)
    )
  );
create policy users_delete_own_progress on public.lesson_progress
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Least privilege: no client role needs TRUNCATE / TRIGGER / REFERENCES.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in select c.relname from pg_class c
           where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
  loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t);
  end loop;
end $$;
