-- T1 (#39): Users (public.profiles), Studios (public.studios), Auth trigger, and strict RLS
-- Canonical domain terminology follows GLOSSARY.md.

-- 1. Shared updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. public.profiles — 1:1 with auth.users (single User identity for Guest, Host, or both)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  email text,
  contact_phone_or_line text,
  is_admin boolean not null default false,
  interests text[] not null default '{}',
  custom_categories text[] not null default '{}',
  favorite_neighborhoods text[] not null default '{}',
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- 3. Admin role lookup helper (SECURITY DEFINER to avoid recursive RLS evaluation)
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

grant execute on function public.is_admin() to anon, authenticated;

-- 4. Prevent non-service-role clients from ever setting or modifying is_admin
create or replace function public.protect_profile_admin_flag()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  jwt_role text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  is_privileged boolean := (
    jwt_role = 'service_role'
    or current_user in ('postgres', 'supabase_admin', 'supabase_auth_admin', 'service_role')
  );
begin
  if not is_privileged then
    if tg_op = 'INSERT' and coalesce(new.is_admin, false) is distinct from false then
      raise exception 'Forbidden: cannot set is_admin' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and new.is_admin is distinct from old.is_admin then
      raise exception 'Forbidden: cannot modify is_admin' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_protect_admin on public.profiles;
create trigger trg_profiles_protect_admin
  before insert or update on public.profiles
  for each row
  execute function public.protect_profile_admin_flag();

-- 5. Automatically create a public.profiles row whenever a new auth.users record is created
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  inferred_name text := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    ''
  );
begin
  insert into public.profiles (id, display_name, email, is_admin)
  values (new.id, inferred_name, new.email, false)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- 6. public.studios — Host brand identity subject to one-time Host Verification
create table if not exists public.studios (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  name text not null,
  bio text not null default '',
  primary_neighborhood text not null default 'Ari',
  teaching_categories text[] not null default '{}',
  custom_categories text[] not null default '{}',
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'approved', 'rejected')),
  rejection_note text,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_studios_verification_status
  on public.studios (verification_status);

drop trigger if exists trg_studios_updated_at on public.studios;
create trigger trg_studios_updated_at
  before update on public.studios
  for each row
  execute function public.set_updated_at();

-- 7. Prevent non-admin users from tampering with Host Verification fields
create or replace function public.protect_studio_verification()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  jwt_role text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  is_privileged boolean := (
    jwt_role = 'service_role'
    or current_user in ('postgres', 'supabase_admin', 'service_role')
    or public.is_admin()
  );
begin
  if not is_privileged then
    if tg_op = 'INSERT' then
      if new.verification_status is distinct from 'pending' then
        raise exception 'Forbidden: new studios must start with pending verification_status' using errcode = '42501';
      end if;
      if new.rejection_note is not null or new.verified_at is not null then
        raise exception 'Forbidden: cannot set verification metadata on studio creation' using errcode = '42501';
      end if;
    elsif tg_op = 'UPDATE' then
      if new.owner_id is distinct from old.owner_id then
        raise exception 'Forbidden: cannot transfer studio ownership' using errcode = '42501';
      end if;
      if new.verification_status is distinct from old.verification_status
        or new.rejection_note is distinct from old.rejection_note
        or new.verified_at is distinct from old.verified_at then
        raise exception 'Forbidden: only platform admins can update studio verification status' using errcode = '42501';
      end if;
    end if;
  else
    -- Auto-stamp verified_at when an admin approves a studio
    if new.verification_status = 'approved' and new.verified_at is null then
      new.verified_at = now();
    elsif new.verification_status <> 'approved' and tg_op = 'UPDATE' and new.verification_status is distinct from old.verification_status then
      new.verified_at = null;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_studios_protect_verification on public.studios;
create trigger trg_studios_protect_verification
  before insert or update on public.studios
  for each row
  execute function public.protect_studio_verification();

-- 8. Row-Level Security (RLS) for public.profiles
alter table public.profiles enable row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists profiles_select_admin on public.profiles;
create policy profiles_select_admin
  on public.profiles
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 9. Row-Level Security (RLS) for public.studios
alter table public.studios enable row level security;

drop policy if exists studios_select_approved on public.studios;
create policy studios_select_approved
  on public.studios
  for select
  to anon, authenticated
  using (verification_status = 'approved');

drop policy if exists studios_select_own on public.studios;
create policy studios_select_own
  on public.studios
  for select
  to authenticated
  using (auth.uid() = owner_id);

drop policy if exists studios_select_admin on public.studios;
create policy studios_select_admin
  on public.studios
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists studios_insert_own_pending on public.studios;
create policy studios_insert_own_pending
  on public.studios
  for insert
  to authenticated
  with check (
    auth.uid() = owner_id
    and verification_status = 'pending'
    and rejection_note is null
    and verified_at is null
  );

drop policy if exists studios_update_own on public.studios;
create policy studios_update_own
  on public.studios
  for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists studios_update_admin on public.studios;
create policy studios_update_admin
  on public.studios
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
