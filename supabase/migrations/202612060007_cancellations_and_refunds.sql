-- T8 (#46): Guest self-cancellation, Host Session cancellation, and refund tracking
-- Atomic SECURITY DEFINER RPCs enforcing snapshotted Cancellation Policy, 24h cutoff,
-- Host Session cancellation override, and manual PromptPay refund tracking (ADR 0001).
-- Canonical domain terminology follows GLOSSARY.md.

-- 1. Allow booked Guests to read their Session row even after the Host cancels it
--    so My Bookings / Ticket pages retain session timestamps, status, and cancel_reason.
drop policy if exists sessions_select_booked_guest on public.sessions;
create policy sessions_select_booked_guest
  on public.sessions
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.bookings b
      where b.session_id = sessions.id
        and b.guest_user_id = auth.uid()
    )
  );

-- 2. Atomic RPC: Guest self-cancels an eligible Booking
--    Enforces snapshotted cancellation_policy_snapshot = 'free_24h' and starts_at > now() + 24 hours.
--    Atomically releases seats, reopens a 'full' Session, and sets status to
--    'cancelled_refund_pending' (when total > 0) or 'cancelled' (when total = 0).
create or replace function public.guest_cancel_booking(
  p_booking_id uuid
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_lookup record;
  v_session record;
  v_booking public.bookings;
  v_new_booked_seats integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required to cancel a booking'
      using errcode = '42501';
  end if;

  select b.id, b.session_id, b.guest_user_id
    into v_lookup
    from public.bookings b
   where b.id = p_booking_id;

  if not found then
    raise exception 'Booking not found'
      using errcode = 'P0002';
  end if;

  if v_lookup.guest_user_id is distinct from v_user_id then
    raise exception 'Forbidden: only the booking guest can cancel this booking'
      using errcode = '42501';
  end if;

  -- Lock Session before Booking to match create_* / host_reject_booking lock ordering
  select s.id, s.starts_at, s.capacity, s.booked_seats, s.status
    into v_session
    from public.sessions s
   where s.id = v_lookup.session_id
   for update;

  if not found then
    raise exception 'Session not found'
      using errcode = 'P0002';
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

  if v_booking.status not in ('pending_verification', 'confirmed') then
    raise exception 'Only upcoming bookings can be cancelled (current status: %)',
      v_booking.status
      using errcode = '22023';
  end if;

  -- Enforce immutable snapshotted Cancellation Policy (never re-read listings.cancellation_policy)
  if v_booking.cancellation_policy_snapshot = 'non_refundable'
     or v_booking.cancellation_policy_snapshot <> 'free_24h' then
    raise exception 'This booking is non-refundable under its cancellation policy'
      using errcode = '22023';
  end if;

  if v_session.starts_at <= now() + interval '24 hours' then
    raise exception 'Free cancellation is only available more than 24 hours before the session starts'
      using errcode = '22023';
  end if;

  v_new_booked_seats := greatest(0, v_session.booked_seats - v_booking.seat_count);

  update public.sessions
     set booked_seats = v_new_booked_seats,
         status = case
           when status = 'full' and v_new_booked_seats < capacity then 'open'
           else status
         end,
         updated_at = now()
   where id = v_session.id;

  update public.bookings
     set status = case
           when v_booking.total > 0 then 'cancelled_refund_pending'
           else 'cancelled'
         end,
         cancelled_at = now(),
         updated_at = now()
   where id = p_booking_id
   returning * into v_booking;

  return v_booking;
end;
$$;

revoke all on function public.guest_cancel_booking(uuid) from public;
revoke all on function public.guest_cancel_booking(uuid) from anon;
grant execute on function public.guest_cancel_booking(uuid) to authenticated;

-- 3. Atomic RPC: Host cancels an entire Session with a required reason
--    Marks Session 'cancelled' with cancel_reason and booked_seats = 0.
--    Overrides 'non_refundable' policy and transitions ALL pending_verification and confirmed
--    Bookings on the Session to 'cancelled_refund_pending' (total > 0) or 'cancelled' (total = 0).
create or replace function public.host_cancel_session(
  p_session_id uuid,
  p_reason text
)
returns setof public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_reason text := trim(coalesce(p_reason, ''));
  v_session record;
begin
  if v_user_id is null then
    raise exception 'Authentication required to cancel a session'
      using errcode = '42501';
  end if;

  if v_reason = '' then
    raise exception 'A cancellation reason is required'
      using errcode = '22023';
  end if;

  -- Lock Session row exclusively
  select
    s.id,
    s.status,
    l.studio_id,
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
    raise exception 'Forbidden: only the owning studio host can cancel this session'
      using errcode = '42501';
  end if;

  if v_session.status = 'cancelled' then
    raise exception 'This session has already been cancelled'
      using errcode = '22023';
  end if;

  update public.sessions
     set status = 'cancelled',
         cancel_reason = v_reason,
         booked_seats = 0,
         updated_at = now()
   where id = p_session_id;

  return query
  update public.bookings b
     set status = case
           when b.total > 0 then 'cancelled_refund_pending'
           else 'cancelled'
         end,
         cancelled_at = now(),
         updated_at = now()
   where b.session_id = p_session_id
     and b.status in ('pending_verification', 'confirmed')
   returning b.*;
end;
$$;

revoke all on function public.host_cancel_session(uuid, text) from public;
revoke all on function public.host_cancel_session(uuid, text) from anon;
grant execute on function public.host_cancel_session(uuid, text) to authenticated;

-- 4. Atomic RPC: Host marks a Cancelled (Refund Pending) Booking as Refunded
create or replace function public.host_mark_booking_refunded(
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
    raise exception 'Authentication required to mark bookings refunded'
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
    raise exception 'Forbidden: only the owning studio host can mark this booking refunded'
      using errcode = '42501';
  end if;

  if v_booking.status <> 'cancelled_refund_pending' then
    raise exception 'Only cancelled bookings pending refund can be marked refunded (current status: %)',
      v_booking.status
      using errcode = '22023';
  end if;

  update public.bookings
     set status = 'refunded',
         refunded_at = now(),
         updated_at = now()
   where id = p_booking_id
   returning * into v_booking;

  return v_booking;
end;
$$;

revoke all on function public.host_mark_booking_refunded(uuid) from public;
revoke all on function public.host_mark_booking_refunded(uuid) from anon;
grant execute on function public.host_mark_booking_refunded(uuid) to authenticated;
