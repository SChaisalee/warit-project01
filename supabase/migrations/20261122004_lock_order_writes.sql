-- Migration: Orders and order lines are written by the server only
-- Created: 2026-11-22
--
-- APPLY ONLY AFTER the app version that creates orders with the service role
-- (/api/checkout from 2026-11-22) is deployed. The previous version inserts
-- orders with the student's own session and would fail once this runs.
--
-- Closes a hole in the old policies: a signed-in student could, straight from
-- the browser, insert extra order_items into their own pending order (and
-- update its columns) before paying; fulfillment then granted every line,
-- so one payment could unlock courses that were never paid for. Orders now
-- also hold the shipping address and delivery status, which students must not
-- be able to change after checkout either.
--
-- After this, students can only READ their own orders and order lines.

drop policy if exists "Users insert own orders" on public.orders;
drop policy if exists "Users update own pending orders" on public.orders;
drop policy if exists "Users insert items into own orders" on public.order_items;

revoke insert, update, delete on public.orders from anon, authenticated;
revoke insert, update, delete on public.order_items from anon, authenticated;

-- (Unchanged: "Users read own orders" and "Users read own order items".)

-- ROLLBACK (re-opens the hole described above — avoid):
-- grant insert, update on public.orders to authenticated;
-- grant insert on public.order_items to authenticated;
-- create policy "Users insert own orders" on public.orders for insert to authenticated
--   with check ((select auth.uid()) = user_id);
-- create policy "Users update own pending orders" on public.orders for update to authenticated
--   using (((select auth.uid()) = user_id) and status = 'pending')
--   with check ((select auth.uid()) = user_id);
-- create policy "Users insert items into own orders" on public.order_items for insert to authenticated
--   with check (exists (select 1 from public.orders o
--     where o.id = order_items.order_id and o.user_id = (select auth.uid()) and o.status = 'pending'));
