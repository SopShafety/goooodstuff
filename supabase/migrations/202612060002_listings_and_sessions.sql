-- T2 (#40): Public Listings, Sessions, Verified-Host Publishing Gate, and strict RLS
-- Canonical domain terminology follows GLOSSARY.md.

-- 1. public.listings — Host-authored local gathering catalog entries
create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  studio_id uuid not null references public.studios(id) on delete cascade,
  slug text not null unique,
  title text not null,
  tagline text not null default '',
  category text not null,
  custom_category_label text,
  neighborhood text not null,
  meeting_point text not null default '',
  meeting_note text not null default '',
  level text not null default 'All levels',
  price integer not null check (price >= 0),
  youth_allowed boolean not null default false,
  youth_price integer not null default 0 check (youth_price >= 0),
  youth_note text,
  duration_hours numeric(4,1) not null default 2 check (duration_hours > 0),
  max_group_size integer not null default 8 check (max_group_size >= 1),
  cancellation_policy text not null default 'free_24h'
    check (cancellation_policy in ('free_24h', 'non_refundable')),
  images jsonb not null default '[]'::jsonb,
  about jsonb not null default '{}'::jsonb,
  promptpay_qr_url text,
  promptpay_account_name text,
  promptpay_id text,
  status text not null default 'paused'
    check (status in ('published', 'paused')),
  rating_avg numeric(3,2) not null default 0
    check (rating_avg >= 0 and rating_avg <= 5),
  review_count integer not null default 0
    check (review_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_listings_studio_id
  on public.listings (studio_id);

create index if not exists idx_listings_status
  on public.listings (status);

create index if not exists idx_listings_category
  on public.listings (category);

create index if not exists idx_listings_neighborhood
  on public.listings (neighborhood);

drop trigger if exists trg_listings_updated_at on public.listings;
create trigger trg_listings_updated_at
  before update on public.listings
  for each row
  execute function public.set_updated_at();

-- 2. Verified-Host & Static PromptPay QR Publishing Gate
create or replace function public.enforce_listing_publish_gate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  studio_status text;
begin
  if new.status = 'published' then
    select s.verification_status
      into studio_status
      from public.studios s
     where s.id = new.studio_id;

    if studio_status is distinct from 'approved' then
      raise exception 'Forbidden: studio must have approved Host Verification before publishing a listing (current status: %)',
        coalesce(studio_status, 'missing')
        using errcode = '42501';
    end if;

    if new.price > 0 and (new.promptpay_qr_url is null or trim(new.promptpay_qr_url) = '') then
      raise exception 'Paid listings (price > 0) require a Static PromptPay QR before publishing'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_listings_publish_gate on public.listings;
create trigger trg_listings_publish_gate
  before insert or update on public.listings
  for each row
  execute function public.enforce_listing_publish_gate();

-- 3. public.sessions — Scheduled occurrences of a Listing
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity integer not null check (capacity >= 1),
  booked_seats integer not null default 0 check (booked_seats >= 0),
  status text not null default 'open'
    check (status in ('open', 'full', 'cancelled')),
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_sessions_booked_le_capacity check (booked_seats <= capacity),
  constraint chk_sessions_ends_after_starts check (ends_at > starts_at)
);

create index if not exists idx_sessions_listing_id_starts_at
  on public.sessions (listing_id, starts_at);

create index if not exists idx_sessions_starts_at_status
  on public.sessions (starts_at, status);

drop trigger if exists trg_sessions_updated_at on public.sessions;
create trigger trg_sessions_updated_at
  before update on public.sessions
  for each row
  execute function public.set_updated_at();

-- 4. Row-Level Security (RLS) for public.listings
alter table public.listings enable row level security;

drop policy if exists listings_select_public on public.listings;
create policy listings_select_public
  on public.listings
  for select
  to anon, authenticated
  using (
    status = 'published'
    and exists (
      select 1
      from public.studios s
      where s.id = listings.studio_id
        and s.verification_status = 'approved'
    )
  );

drop policy if exists listings_select_own on public.listings;
create policy listings_select_own
  on public.listings
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.studios s
      where s.id = listings.studio_id
        and s.owner_id = auth.uid()
    )
  );

drop policy if exists listings_select_admin on public.listings;
create policy listings_select_admin
  on public.listings
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists listings_insert_own on public.listings;
create policy listings_insert_own
  on public.listings
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.studios s
      where s.id = listings.studio_id
        and s.owner_id = auth.uid()
    )
  );

drop policy if exists listings_update_own on public.listings;
create policy listings_update_own
  on public.listings
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.studios s
      where s.id = listings.studio_id
        and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.studios s
      where s.id = listings.studio_id
        and s.owner_id = auth.uid()
    )
  );

drop policy if exists listings_delete_own on public.listings;
create policy listings_delete_own
  on public.listings
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.studios s
      where s.id = listings.studio_id
        and s.owner_id = auth.uid()
    )
  );

-- 5. Row-Level Security (RLS) for public.sessions
alter table public.sessions enable row level security;

drop policy if exists sessions_select_public on public.sessions;
create policy sessions_select_public
  on public.sessions
  for select
  to anon, authenticated
  using (
    status <> 'cancelled'
    and exists (
      select 1
      from public.listings l
      join public.studios s on s.id = l.studio_id
      where l.id = sessions.listing_id
        and l.status = 'published'
        and s.verification_status = 'approved'
    )
  );

drop policy if exists sessions_select_own on public.sessions;
create policy sessions_select_own
  on public.sessions
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.listings l
      join public.studios s on s.id = l.studio_id
      where l.id = sessions.listing_id
        and s.owner_id = auth.uid()
    )
  );

drop policy if exists sessions_select_admin on public.sessions;
create policy sessions_select_admin
  on public.sessions
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists sessions_insert_own on public.sessions;
create policy sessions_insert_own
  on public.sessions
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.listings l
      join public.studios s on s.id = l.studio_id
      where l.id = sessions.listing_id
        and s.owner_id = auth.uid()
    )
  );

drop policy if exists sessions_update_own on public.sessions;
create policy sessions_update_own
  on public.sessions
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.listings l
      join public.studios s on s.id = l.studio_id
      where l.id = sessions.listing_id
        and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.listings l
      join public.studios s on s.id = l.studio_id
      where l.id = sessions.listing_id
        and s.owner_id = auth.uid()
    )
  );

drop policy if exists sessions_delete_own on public.sessions;
create policy sessions_delete_own
  on public.sessions
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.listings l
      join public.studios s on s.id = l.studio_id
      where l.id = sessions.listing_id
        and s.owner_id = auth.uid()
    )
  );
