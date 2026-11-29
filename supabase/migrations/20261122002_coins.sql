-- Migration: Coin economy (balances + ledger)
-- Created: 2026-11-22
-- Additive only. No coins are awarded by anything yet; every account starts
-- (and, for existing accounts, is initialised) at 0.
--
-- * user_coins          one balance row per user, never negative
-- * coin_transactions   append-only ledger; every balance change has a row
-- * apply_coin_transaction  the ONLY way to change a balance: atomic,
--                       idempotent per key, refuses to go below zero.
--                       Service role only — students can read their own
--                       balance/history but never write either table.

create table if not exists public.user_coins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  balance    integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.coin_transactions (
  id              bigint generated always as identity primary key,
  user_id         uuid not null references auth.users(id) on delete cascade,
  amount          integer not null check (amount <> 0),
  kind            text not null check (kind in ('earn', 'spend', 'admin_grant', 'admin_deduct')),
  source          text not null check (char_length(source) between 1 and 50),
  reason          text not null default '' check (char_length(reason) <= 300),
  reference_id    text check (reference_id is null or char_length(reference_id) <= 100),
  idempotency_key text not null unique check (char_length(idempotency_key) between 1 and 200),
  balance_after   integer not null check (balance_after >= 0),
  created_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  -- earning adds, spending subtracts
  constraint coin_transactions_sign_check check (
    (kind in ('earn', 'admin_grant') and amount > 0)
    or (kind in ('spend', 'admin_deduct') and amount < 0)
  )
);

create index if not exists idx_coin_transactions_user
  on public.coin_transactions (user_id, created_at desc);

alter table public.user_coins enable row level security;
alter table public.coin_transactions enable row level security;

drop policy if exists "Users read own coin balance" on public.user_coins;
create policy "Users read own coin balance" on public.user_coins
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users read own coin history" on public.coin_transactions;
create policy "Users read own coin history" on public.coin_transactions
  for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.user_coins from anon, authenticated;
revoke all on public.coin_transactions from anon, authenticated;
grant select on public.user_coins to authenticated;
grant select on public.coin_transactions to authenticated;
grant all on public.user_coins to service_role;
grant all on public.coin_transactions to service_role;

-- ---------------------------------------------------------------------------
-- Every account gets a 0 balance: new accounts via trigger, existing ones by
-- the backfill below. (The app also treats a missing row as 0.)
-- ---------------------------------------------------------------------------
create or replace function public.init_user_coins()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into user_coins (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke execute on function public.init_user_coins() from anon, authenticated, public;

drop trigger if exists on_profile_created_init_coins on public.profiles;
create trigger on_profile_created_init_coins
  after insert on public.profiles
  for each row execute function public.init_user_coins();

insert into public.user_coins (user_id)
select id from auth.users
on conflict (user_id) do nothing;

-- ---------------------------------------------------------------------------
-- The only way to change a balance.
--   p_amount > 0 for earn/admin_grant, < 0 for spend/admin_deduct.
--   Re-sending the same p_idempotency_key returns the original result
--   (was_duplicate = true) instead of applying it twice; reusing a key for a
--   different user/amount raises 'idempotency_key_conflict'.
--   A change that would take the balance below 0 raises 'insufficient_coins'.
-- ---------------------------------------------------------------------------
create or replace function public.apply_coin_transaction(
  p_user_id uuid,
  p_amount integer,
  p_kind text,
  p_source text,
  p_reason text,
  p_idempotency_key text,
  p_reference_id text default null,
  p_created_by uuid default null
)
returns table (transaction_id bigint, balance integer, was_duplicate boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing coin_transactions%rowtype;
  v_balance integer;
  v_tx_id bigint;
begin
  select * into v_existing from coin_transactions where idempotency_key = p_idempotency_key;
  if found then
    if v_existing.user_id <> p_user_id or v_existing.amount <> p_amount then
      raise exception 'idempotency_key_conflict';
    end if;
    return query
      select v_existing.id, (select c.balance from user_coins c where c.user_id = p_user_id), true;
    return;
  end if;

  begin
    insert into user_coins (user_id) values (p_user_id) on conflict (user_id) do nothing;

    select c.balance into v_balance from user_coins c where c.user_id = p_user_id for update;
    if v_balance + p_amount < 0 then
      raise exception 'insufficient_coins';
    end if;

    update user_coins
    set balance = v_balance + p_amount, updated_at = now()
    where user_id = p_user_id;

    insert into coin_transactions (
      user_id, amount, kind, source, reason, reference_id,
      idempotency_key, balance_after, created_by
    )
    values (
      p_user_id, p_amount, p_kind, p_source, coalesce(p_reason, ''), p_reference_id,
      p_idempotency_key, v_balance + p_amount, p_created_by
    )
    returning id into v_tx_id;
  exception when unique_violation then
    -- A concurrent call with the same key won the race; this block's balance
    -- update has been rolled back. Report the winner's transaction.
    select * into v_existing from coin_transactions where idempotency_key = p_idempotency_key;
    return query
      select v_existing.id, (select c.balance from user_coins c where c.user_id = p_user_id), true;
    return;
  end;

  return query select v_tx_id, v_balance + p_amount, false;
end;
$$;

revoke execute on function public.apply_coin_transaction(uuid, integer, text, text, text, text, text, uuid)
  from anon, authenticated, public;
grant execute on function public.apply_coin_transaction(uuid, integer, text, text, text, text, text, uuid)
  to service_role;

-- ROLLBACK:
-- drop function if exists public.apply_coin_transaction(uuid, integer, text, text, text, text, text, uuid);
-- drop trigger if exists on_profile_created_init_coins on public.profiles;
-- drop function if exists public.init_user_coins();
-- drop table if exists public.coin_transactions;
-- drop table if exists public.user_coins;
