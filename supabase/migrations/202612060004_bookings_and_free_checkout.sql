-- T5 (#43): Bookings schema, strict RLS, and atomic Free Listing (฿0) checkout RPC
-- Canonical domain terminology follows GLOSSARY.md.

-- 1. public.bookings — Guest reservations across free, PromptPay, and walk-in flows
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  ticket_code text not null unique,
  session_id uuid not null references public.sessions(id) on delete restrict,
  listing_id uuid not null references public.listings(id) on delete cascade,
  studio_id uuid not null references public.studios(id) on delete cascade,
  guest_user_id uuid references public.profiles(id) on delete set null,
  guest_name text not null,
  guest_contact text not null,
  guest_note text,
  adults integer not null default 1 check (adults >= 0),
  youths integer not null default 0 check (youths >= 0),
  seat_count integer generated always as (adults + youths) stored,
  unit_price_snapshot integer not null check (unit_price_snapshot >= 0),
  youth_price_snapshot integer not null default 0 check (youth_price_snapshot >= 0),
  subtotal integer not null check (subtotal >= 0),
  total integer not null check (total >= 0),
  cancellation_policy_snapshot text not null
    check (cancellation_policy_snapshot in ('free_24h', 'non_refundable')),
  payment_method text not null default 'free'
    check (payment_method in ('free', 'promptpay', 'walk_in')),
  transfer_slip_path text,
  rejection_reason text,
  is_walk_in boolean not null default false,
  status text not null
    check (
      status in (
        'pending_verification',
        'confirmed',
        'checked_in',
        'rejected',
        'cancelled_refund_pending',
        'refunded',
        'cancelled'
      )
    ),
  checked_in_at timestamptz,
  cancelled_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_bookings_seat_count_positive check (adults + youths >= 1)
);

create index if not exists idx_bookings_guest_user_id_created_at
  on public.bookings (guest_user_id, created_at desc);

create index if not exists idx_bookings_studio_id_created_at
  on public.bookings (studio_id, created_at desc);

create index if not exists idx_bookings_session_id
  on public.bookings (session_id);

create index if not exists idx_bookings_listing_id
  on public.bookings (listing_id);

create index if not exists idx_bookings_status
  on public.bookings (status);

drop trigger if exists trg_bookings_updated_at on public.bookings;
create trigger trg_bookings_updated_at
  before update on public.bookings
  for each row
  execute function public.set_updated_at();

-- 2. Strict Row-Level Security (RLS) for public.bookings
-- Read-only policies for Guests, Studio owners, and Admins; all mutations occur via SECURITY DEFINER RPCs.
alter table public.bookings enable row level security;

drop policy if exists bookings_select_guest on public.bookings;
create policy bookings_select_guest
  on public.bookings
  for select
  to authenticated
  using (auth.uid() = guest_user_id);

drop policy if exists bookings_select_studio_owner on public.bookings;
create policy bookings_select_studio_owner
  on public.bookings
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.studios s
      where s.id = bookings.studio_id
        and s.owner_id = auth.uid()
    )
  );

drop policy if exists bookings_select_admin on public.bookings;
create policy bookings_select_admin
  on public.bookings
  for select
  to authenticated
  using (public.is_admin());

-- 3. Unique Ticket code generator helper (GS-XXXXX)
create or replace function public.generate_ticket_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  v_attempt integer := 0;
  v_i integer;
  v_suffix text;
begin
  loop
    v_attempt := v_attempt + 1;
    v_suffix := '';
    for v_i in 1..5 loop
      v_suffix := v_suffix || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::integer, 1);
    end loop;
    v_code := 'GS-' || v_suffix;

    exit when not exists (
      select 1
      from public.bookings b
      where b.ticket_code = v_code
    );

    if v_attempt >= 25 then
      v_code := 'GS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
      exit;
    end if;
  end loop;

  return v_code;
end;
$$;

revoke all on function public.generate_ticket_code() from public;

-- 4. Atomic Free Listing (฿0) checkout RPC
create or replace function public.create_free_booking(
  p_session_id uuid,
  p_adults integer,
  p_youths integer,
  p_guest_name text,
  p_guest_contact text,
  p_guest_note text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_adults integer := coalesce(p_adults, 0);
  v_youths integer := coalesce(p_youths, 0);
  v_seats integer := v_adults + v_youths;
  v_guest_name text := trim(coalesce(p_guest_name, ''));
  v_guest_contact text := trim(coalesce(p_guest_contact, ''));
  v_guest_note text := nullif(trim(coalesce(p_guest_note, '')), '');
  v_session record;
  v_new_booked_seats integer;
  v_ticket_code text;
  v_booking public.bookings;
begin
  if v_user_id is null then
    raise exception 'Authentication required to create a booking'
      using errcode = '42501';
  end if;

  if v_adults < 0 or v_youths < 0 or v_seats < 1 then
    raise exception 'At least one guest seat is required'
      using errcode = '22023';
  end if;

  if v_guest_contact = '' then
    raise exception 'Guest phone number or LINE ID is required'
      using errcode = '22023';
  end if;

  if v_guest_name = '' then
    select coalesce(
             nullif(trim(p.display_name), ''),
             nullif(trim(p.email), ''),
             'Guest'
           )
      into v_guest_name
      from public.profiles p
     where p.id = v_user_id;

    v_guest_name := coalesce(nullif(trim(v_guest_name), ''), 'Guest');
  end if;

  -- Lock the target Session row exclusively to serialize concurrent seat claims
  select
    s.id as session_id,
    s.listing_id,
    s.starts_at,
    s.capacity,
    s.booked_seats,
    s.status as session_status,
    l.studio_id,
    l.status as listing_status,
    l.price as listing_price,
    l.cancellation_policy,
    st.verification_status
  into v_session
  from public.sessions s
  join public.listings l on l.id = s.listing_id
  join public.studios st on st.id = l.studio_id
  where s.id = p_session_id
  for update of s;

  if not found then
    raise exception 'Session not found'
      using errcode = 'P0002';
  end if;

  if v_session.verification_status <> 'approved' then
    raise exception 'This studio is not verified for public bookings'
      using errcode = '42501';
  end if;

  if v_session.listing_status <> 'published' then
    raise exception 'This listing is not currently open for bookings'
      using errcode = '22023';
  end if;

  if v_session.listing_price <> 0 then
    raise exception 'Paid listings (price > 0) require PromptPay checkout'
      using errcode = '22023';
  end if;

  if v_session.session_status <> 'open' then
    raise exception 'This session is sold out or no longer open'
      using errcode = 'P0001';
  end if;

  if v_session.starts_at <= now() then
    raise exception 'This session has already started'
      using errcode = '22023';
  end if;

  if v_session.booked_seats + v_seats > v_session.capacity then
    raise exception 'Not enough seats left for this session (% remaining)',
      greatest(0, v_session.capacity - v_session.booked_seats)
      using errcode = 'P0001';
  end if;

  v_new_booked_seats := v_session.booked_seats + v_seats;

  update public.sessions
     set booked_seats = v_new_booked_seats,
         status = case
           when v_new_booked_seats >= capacity then 'full'
           else status
         end
   where id = p_session_id;

  v_ticket_code := public.generate_ticket_code();

  insert into public.bookings (
    ticket_code,
    session_id,
    listing_id,
    studio_id,
    guest_user_id,
    guest_name,
    guest_contact,
    guest_note,
    adults,
    youths,
    unit_price_snapshot,
    youth_price_snapshot,
    subtotal,
    total,
    cancellation_policy_snapshot,
    payment_method,
    is_walk_in,
    status
  )
  values (
    v_ticket_code,
    p_session_id,
    v_session.listing_id,
    v_session.studio_id,
    v_user_id,
    v_guest_name,
    v_guest_contact,
    v_guest_note,
    v_adults,
    v_youths,
    0,
    0,
    0,
    0,
    v_session.cancellation_policy,
    'free',
    false,
    'confirmed'
  )
  returning * into v_booking;

  update public.profiles
     set contact_phone_or_line = v_guest_contact
   where id = v_user_id
     and (contact_phone_or_line is null or trim(contact_phone_or_line) = '');

  return v_booking;
end;
$$;

revoke all on function public.create_free_booking(uuid, integer, integer, text, text, text) from public;
grant execute on function public.create_free_booking(uuid, integer, integer, text, text, text) to authenticated;
