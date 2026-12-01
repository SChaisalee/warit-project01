-- Separate first / last name on profiles, kept in sync with full_name, plus a
-- self-only check for whether the signed-in account has a password (Google-only
-- accounts don't, and are asked to set one so they can also sign in by email).

alter table public.profiles
  add column if not exists first_name text,
  add column if not exists last_name text;

alter table public.profiles
  drop constraint if exists profiles_first_name_check,
  drop constraint if exists profiles_last_name_check;

alter table public.profiles
  add constraint profiles_first_name_check
    check (first_name is null or (char_length(first_name) between 1 and 60 and first_name !~ '[[:cntrl:]]')),
  add constraint profiles_last_name_check
    check (last_name is null or (char_length(last_name) between 1 and 60 and last_name !~ '[[:cntrl:]]'));

-- Trim the parts and rebuild full_name whenever both are present, so every
-- existing reader of full_name (navbar, admin, receipts) gets "ชื่อ นามสกุล".
create or replace function public.profiles_sync_full_name()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.first_name := nullif(btrim(new.first_name), '');
  new.last_name := nullif(btrim(new.last_name), '');
  if new.first_name is not null and new.last_name is not null then
    new.full_name := new.first_name || ' ' || new.last_name;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_sync_full_name on public.profiles;
create trigger trg_profiles_sync_full_name
  before insert or update of first_name, last_name on public.profiles
  for each row execute function public.profiles_sync_full_name();

-- Students edit only their own name parts (RLS policy "Users can update their
-- own profile" already limits the row).
grant update (first_name, last_name) on public.profiles to authenticated;

-- Email sign-up sends first_name / last_name in user metadata. Google sign-up
-- doesn't, so those accounts land on /complete-profile. Values are cleaned
-- here so a bad metadata value can never make sign-up itself fail.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fn text := nullif(left(btrim(regexp_replace(coalesce(new.raw_user_meta_data ->> 'first_name', ''), '[[:cntrl:]]', '', 'g')), 60), '');
  ln text := nullif(left(btrim(regexp_replace(coalesce(new.raw_user_meta_data ->> 'last_name', ''), '[[:cntrl:]]', '', 'g')), 60), '');
begin
  insert into public.profiles (id, full_name, email, first_name, last_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email,
    fn,
    ln
  );
  return new;
end;
$$;

-- Whether the caller's own account has a password set. Only ever answers for
-- auth.uid(), so it reveals nothing about other users.
create or replace function public.auth_has_password()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid()
      and coalesce(u.encrypted_password, '') <> ''
  );
$$;

revoke all on function public.auth_has_password() from public, anon;
grant execute on function public.auth_has_password() to authenticated;
