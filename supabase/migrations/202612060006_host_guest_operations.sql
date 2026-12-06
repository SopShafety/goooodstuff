-- T7 (#45): Host slip verification, Guest List, Check-In, and Walk-in Guests
-- Atomic Host RPCs (SECURITY DEFINER), overdue-slip tracking, and scoped Guest profile email visibility for Studio owners.
-- Canonical domain terminology follows GLOSSARY.md and ADR 0003.

-- 1. Overdue Transfer Slip reminder tracking & index on public.bookings
alter table public.bookings
  add column if not exists overdue_reminder_sent_at timestamptz;

create index if not exists idx_bookings_pending_created_at
  on public.bookings (created_at)
  where status = 'pending_verification';

-- 2. Allow a Studio owner to read basic profile fields (including email) ONLY for Guests
--    who have a Booking in their Studio. Does not relax isolation for any other profiles.
drop policy if exists profiles_select_studio_booking_guest on public.profiles;
create policy profiles_select_studio_booking_guest
  on public.profiles
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.bookings b
      join public.studios s on s.id = b.studio_id
      where b.guest_user_id = profiles.id
        and s.owner_id = auth.uid()
    )
  );

-- 3. Atomic RPC: Host approves a Pending Verification Booking
--    Seats remain held in sessions.booked_seats; Guest's Ticket is unlocked.
create or replace function public.host_approve_booking(
  p_booking_id uuid
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_owner_id uuid;
  v_booking public.bookings;
begin
  if v_user_id is null then
    raise exception 'Authentication required to approve bookings'
      using errcode = '42501';
  end if;

  -- Lock the target Booking row exclusively
  select b.*
    into v_booking
    from public.bookings b
   where b.id = p_booking_id
   for update;

  if not found then
    raise exception 'Booking not found'
      using errcode = 'P0002';
  end if;

  select s.owner_id
    into v_owner_id
    from public.studios s
   where s.id = v_booking.studio_id;

  if v_owner_id is distinct from v_user_id then
    raise exception 'Forbidden: only the owning studio host can approve this booking'
      using errcode = '42501';
  end if;

  if v_booking.status <> 'pending_verification' then
    raise exception 'Only pending verification bookings can be approved (current status: %)',
      v_booking.status
      using errcode = '22023';
  end if;

  update public.bookings
     set status = 'confirmed',
         updated_at = now()
   where id = p_booking_id
   returning * into v_booking;

  return v_booking;
end;
$$;

revoke all on function public.host_approve_booking(uuid) from public;
revoke all on function public.host_approve_booking(uuid) from anon;
grant execute on function public.host_approve_booking(uuid) to authenticated;

-- 4. Atomic RPC: Host rejects a Pending Verification Booking with required reason
--    Transitions to terminal 'rejected', releases held seats immediately, and reopens 'full' Session.
create or replace function public.host_reject_booking(
  p_booking_id uuid,
  p_reason text
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_reason text := trim(coalesce(p_reason, ''));
  v_lookup record;
  v_session record;
  v_booking public.bookings;
  v_new_booked_seats integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required to reject bookings'
      using errcode = '42501';
  end if;

  if v_reason = '' then
    raise exception 'A rejection reason is required'
      using errcode = '22023';
  end if;

  select b.id, b.session_id, b.studio_id, st.owner_id
    into v_lookup
    from public.bookings b
    join public.studios st on st.id = b.studio_id
   where b.id = p_booking_id;

  if not found then
    raise exception 'Booking not found'
      using errcode = 'P0002';
  end if;

  if v_lookup.owner_id is distinct from v_user_id then
    raise exception 'Forbidden: only the owning studio host can reject this booking'
      using errcode = '42501';
  end if;

  -- Lock Session before Booking to match create_free_booking / create_paid_booking lock ordering
  select s.id, s.capacity, s.booked_seats, s.status
    into v_session
    from public.sessions s
   where s.id = v_lookup.session_id
   for update;

  select b.*
    into v_booking
    from public.bookings b
   where b.id = p_booking_id
   for update;

  if not found then
    raise exception 'Booking not found'
      using errcode = 'P0002';
  end if;

  if v_booking.status <> 'pending_verification' then
    raise exception 'Only pending verification bookings can be rejected (current status: %)',
      v_booking.status
      using errcode = '22023';
  end if;

  update public.bookings
     set status = 'rejected',
         rejection_reason = v_reason,
         updated_at = now()
   where id = p_booking_id
   returning * into v_booking;

  v_new_booked_seats := greatest(0, v_session.booked_seats - v_booking.seat_count);

  update public.sessions
     set booked_seats = v_new_booked_seats,
         status = case
           when status = 'full' and v_new_booked_seats < capacity then 'open'
           else status
         end,
         updated_at = now()
   where id = v_session.id;

  return v_booking;
end;
$$;

revoke all on function public.host_reject_booking(uuid, text) from public;
revoke all on function public.host_reject_booking(uuid, text) from anon;
grant execute on function public.host_reject_booking(uuid, text) to authenticated;

-- 5. Atomic RPC: Host checks in a Confirmed Booking
create or replace function public.host_check_in_booking(
  p_booking_id uuid
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_owner_id uuid;
  v_booking public.bookings;
begin
  if v_user_id is null then
    raise exception 'Authentication required to check in guests'
      using errcode = '42501';
  end if;

  select b.*
    into v_booking
    from public.bookings b
   where b.id = p_booking_id
   for update;

  if not found then
    raise exception 'Booking not found'
      using errcode = 'P0002';
  end if;

  select s.owner_id
    into v_owner_id
    from public.studios s
   where s.id = v_booking.studio_id;

  if v_owner_id is distinct from v_user_id then
    raise exception 'Forbidden: only the owning studio host can check in guests'
      using errcode = '42501';
  end if;

  if v_booking.status <> 'confirmed' then
    raise exception 'Only confirmed bookings can be checked in (current status: %)',
      v_booking.status
      using errcode = '22023';
  end if;

  update public.bookings
     set status = 'checked_in',
         checked_in_at = now(),
         updated_at = now()
   where id = p_booking_id
   returning * into v_booking;

  return v_booking;
end;
$$;

revoke all on function public.host_check_in_booking(uuid) from public;
revoke all on function public.host_check_in_booking(uuid) from anon;
grant execute on function public.host_check_in_booking(uuid) to authenticated;

-- 6. Atomic RPC: Host adds a Walk-in Guest to a Session
create or replace function public.host_add_walk_in_guest(
  p_session_id uuid,
  p_guest_name text,
  p_guest_contact text,
  p_adults integer,
  p_youths integer,
  p_guest_note text default null,
  p_check_in_now boolean default false
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_guest_name text := trim(coalesce(p_guest_name, ''));
  v_guest_contact text := trim(coalesce(p_guest_contact, ''));
  v_guest_note text := nullif(trim(coalesce(p_guest_note, '')), '');
  v_adults integer := coalesce(p_adults, 0);
  v_youths integer := coalesce(p_youths, 0);
  v_seats integer := v_adults + v_youths;
  v_check_in_now boolean := coalesce(p_check_in_now, false);
  v_session record;
  v_unit_price integer;
  v_youth_price integer;
  v_subtotal integer;
  v_new_booked_seats integer;
  v_ticket_code text;
  v_booking public.bookings;
begin
  if v_user_id is null then
    raise exception 'Authentication required to add a walk-in guest'
      using errcode = '42501';
  end if;

  if v_guest_name = '' then
    raise exception 'Guest name is required'
      using errcode = '22023';
  end if;

  if v_adults < 0 or v_youths < 0 or v_seats < 1 then
    raise exception 'At least one guest seat is required'
      using errcode = '22023';
  end if;

  -- Lock Session row exclusively to serialize seat capacity updates
  select
    s.id as session_id,
    s.listing_id,
    s.capacity,
    s.booked_seats,
    s.status as session_status,
    l.studio_id,
    l.price as listing_price,
    l.youth_allowed,
    l.youth_price as listing_youth_price,
    l.cancellation_policy,
    st.owner_id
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

  if v_session.owner_id is distinct from v_user_id then
    raise exception 'Forbidden: only the owning studio host can add walk-in guests'
      using errcode = '42501';
  end if;

  if v_session.session_status = 'cancelled' then
    raise exception 'Cannot add a walk-in guest to a cancelled session'
      using errcode = '22023';
  end if;

  if v_youths > 0 and not v_session.youth_allowed then
    raise exception 'This listing does not allow youth guests'
      using errcode = '22023';
  end if;

  if v_session.booked_seats + v_seats > v_session.capacity then
    raise exception 'Not enough seats left for this session (% remaining)',
      greatest(0, v_session.capacity - v_session.booked_seats)
      using errcode = 'P0001';
  end if;

  v_unit_price := v_session.listing_price;
  v_youth_price := case
    when v_session.youth_allowed then v_session.listing_youth_price
    else 0
  end;
  v_subtotal := v_adults * v_unit_price + v_youths * v_youth_price;

  v_new_booked_seats := v_session.booked_seats + v_seats;

  update public.sessions
     set booked_seats = v_new_booked_seats,
         status = case
           when v_new_booked_seats >= capacity then 'full'
           else status
         end,
         updated_at = now()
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
    status,
    checked_in_at
  )
  values (
    v_ticket_code,
    p_session_id,
    v_session.listing_id,
    v_session.studio_id,
    null,
    v_guest_name,
    v_guest_contact,
    v_guest_note,
    v_adults,
    v_youths,
    v_unit_price,
    v_youth_price,
    v_subtotal,
    v_subtotal,
    v_session.cancellation_policy,
    'walk_in',
    true,
    case when v_check_in_now then 'checked_in' else 'confirmed' end,
    case when v_check_in_now then now() else null end
  )
  returning * into v_booking;

  return v_booking;
end;
$$;

revoke all on function public.host_add_walk_in_guest(uuid, text, text, integer, integer, text, boolean) from public;
revoke all on function public.host_add_walk_in_guest(uuid, text, text, integer, integer, text, boolean) from anon;
grant execute on function public.host_add_walk_in_guest(uuid, text, text, integer, integer, text, boolean) to authenticated;
