-- T9 (#47): Verified-attendee Reviews, live Listing rating aggregation trigger, strict RLS, and atomic submission RPC
-- Canonical domain terminology follows GLOSSARY.md.

-- 1. public.reviews — Verified Guest reviews (at most one per User per Listing)
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reviewer_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now(),
  constraint uq_reviews_listing_user unique (listing_id, user_id)
);

create index if not exists idx_reviews_listing_id_created_at
  on public.reviews (listing_id, created_at desc);

create index if not exists idx_reviews_user_id
  on public.reviews (user_id);

create index if not exists idx_reviews_booking_id
  on public.reviews (booking_id);

-- 2. Live Listing rating aggregation trigger (recomputes rating_avg & review_count atomically)
create or replace function public.recompute_listing_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target_listing_id uuid;
  v_old_listing_id uuid;
begin
  if tg_op = 'DELETE' then
    v_target_listing_id := old.listing_id;
  elsif tg_op = 'INSERT' then
    v_target_listing_id := new.listing_id;
  else
    v_target_listing_id := new.listing_id;
    if old.listing_id is distinct from new.listing_id then
      v_old_listing_id := old.listing_id;
    end if;
  end if;

  if v_target_listing_id is not null then
    update public.listings l
       set rating_avg = coalesce(
             (
               select round(avg(r.rating)::numeric, 2)
                 from public.reviews r
                where r.listing_id = v_target_listing_id
             ),
             0
           ),
           review_count = (
             select count(*)::integer
               from public.reviews r
              where r.listing_id = v_target_listing_id
           ),
           updated_at = now()
     where l.id = v_target_listing_id;
  end if;

  if v_old_listing_id is not null then
    update public.listings l
       set rating_avg = coalesce(
             (
               select round(avg(r.rating)::numeric, 2)
                 from public.reviews r
                where r.listing_id = v_old_listing_id
             ),
             0
           ),
           review_count = (
             select count(*)::integer
               from public.reviews r
              where r.listing_id = v_old_listing_id
           ),
           updated_at = now()
     where l.id = v_old_listing_id;
  end if;

  return null;
end;
$$;

revoke all on function public.recompute_listing_rating() from public;
revoke all on function public.recompute_listing_rating() from anon;

drop trigger if exists trg_reviews_recompute_listing_rating on public.reviews;
create trigger trg_reviews_recompute_listing_rating
  after insert or update or delete on public.reviews
  for each row
  execute function public.recompute_listing_rating();

-- 3. Strict Row-Level Security (RLS) for public.reviews
-- Public read for published Listings under approved Studios; authors, Studio owners, and Admins can also read.
-- Direct client INSERT/UPDATE/DELETE are blocked — all submissions happen strictly via submit_listing_review RPC.
alter table public.reviews enable row level security;

drop policy if exists reviews_select_public on public.reviews;
create policy reviews_select_public
  on public.reviews
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.listings l
      join public.studios s on s.id = l.studio_id
      where l.id = reviews.listing_id
        and l.status = 'published'
        and s.verification_status = 'approved'
    )
  );

drop policy if exists reviews_select_author on public.reviews;
create policy reviews_select_author
  on public.reviews
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists reviews_select_studio_owner on public.reviews;
create policy reviews_select_studio_owner
  on public.reviews
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.listings l
      join public.studios s on s.id = l.studio_id
      where l.id = reviews.listing_id
        and s.owner_id = auth.uid()
    )
  );

drop policy if exists reviews_select_admin on public.reviews;
create policy reviews_select_admin
  on public.reviews
  for select
  to authenticated
  using (public.is_admin());

-- 4. Atomic SECURITY DEFINER RPC: submit a verified Guest Review for a Listing
create or replace function public.submit_listing_review(
  p_listing_id uuid,
  p_rating integer,
  p_comment text default ''
)
returns public.reviews
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_comment text := trim(coalesce(p_comment, ''));
  v_booking_id uuid;
  v_reviewer_name text;
  v_review public.reviews;
begin
  if v_user_id is null then
    raise exception 'Authentication required to submit a review'
      using errcode = '42501';
  end if;

  if p_listing_id is null then
    raise exception 'Listing ID is required'
      using errcode = '22023';
  end if;

  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Rating must be between 1 and 5 stars'
      using errcode = '22023';
  end if;

  if char_length(v_comment) > 2000 then
    raise exception 'Review comment must be 2000 characters or fewer'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
      from public.listings l
     where l.id = p_listing_id
  ) then
    raise exception 'Listing not found'
      using errcode = 'P0002';
  end if;

  -- Enforce at most 1 Review per User per Listing (backed by uq_reviews_listing_user)
  if exists (
    select 1
      from public.reviews r
     where r.listing_id = p_listing_id
       and r.user_id = v_user_id
  ) then
    raise exception 'You have already reviewed this listing'
      using errcode = '23505';
  end if;

  -- Verify real attendance: Guest holds a Booking for this Listing that is Checked In
  -- OR Confirmed with a Session end timestamp in the past.
  select b.id
    into v_booking_id
    from public.bookings b
    join public.sessions s on s.id = b.session_id
   where b.listing_id = p_listing_id
     and b.guest_user_id = v_user_id
     and (
       b.status = 'checked_in'
       or (b.status = 'confirmed' and s.ends_at <= now())
     )
   order by
     case when b.status = 'checked_in' then 0 else 1 end,
     coalesce(b.checked_in_at, s.ends_at) desc,
     b.created_at desc
   limit 1;

  if v_booking_id is null then
    raise exception 'Only verified guests who have checked in or completed a confirmed session can review this listing'
      using errcode = '42501';
  end if;

  -- Snapshot reviewer_name from profiles.display_name (fallback 'Guest')
  select coalesce(
           nullif(trim(p.display_name), ''),
           'Guest'
         )
    into v_reviewer_name
    from public.profiles p
   where p.id = v_user_id;

  v_reviewer_name := coalesce(nullif(trim(v_reviewer_name), ''), 'Guest');

  insert into public.reviews (
    listing_id,
    booking_id,
    user_id,
    reviewer_name,
    rating,
    comment
  )
  values (
    p_listing_id,
    v_booking_id,
    v_user_id,
    v_reviewer_name,
    p_rating,
    v_comment
  )
  returning * into v_review;

  return v_review;
end;
$$;

revoke all on function public.submit_listing_review(uuid, integer, text) from public;
revoke all on function public.submit_listing_review(uuid, integer, text) from anon;
grant execute on function public.submit_listing_review(uuid, integer, text) to authenticated;
