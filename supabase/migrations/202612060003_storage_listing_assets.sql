-- T4 (#42): Supabase Storage buckets & owner-scoped RLS for Listing cover photos and Static PromptPay QRs,
-- plus atomic booked-seat protection on public.sessions.
-- Canonical domain terminology follows GLOSSARY.md.

-- 1. Create public Storage buckets with strict image MIME & 5MB size limits
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'listing-covers',
    'listing-covers',
    true,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'promptpay-qrs',
    'promptpay-qrs',
    true,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp']
  )
on conflict (id) do nothing;

-- 2. Storage RLS policies on storage.objects
-- Public read for cover photos and Static PromptPay QRs
drop policy if exists listing_assets_select_public on storage.objects;
create policy listing_assets_select_public
  on storage.objects
  for select
  to anon, authenticated
  using (
    bucket_id in ('listing-covers', 'promptpay-qrs')
  );

-- Authenticated Hosts can only upload into their own top-level folder: {auth.uid()}/...
drop policy if exists listing_assets_insert_own on storage.objects;
create policy listing_assets_insert_own
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id in ('listing-covers', 'promptpay-qrs')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists listing_assets_update_own on storage.objects;
create policy listing_assets_update_own
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id in ('listing-covers', 'promptpay-qrs')
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id in ('listing-covers', 'promptpay-qrs')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists listing_assets_delete_own on storage.objects;
create policy listing_assets_delete_own
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id in ('listing-covers', 'promptpay-qrs')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 3. Protect sessions with active bookings from being deleted by non-privileged callers
create or replace function public.protect_booked_session_delete()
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
  if not is_privileged and old.booked_seats > 0 then
    raise exception 'Cannot delete a session that already has % booked seat(s)', old.booked_seats
      using errcode = '23514';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_sessions_protect_booked_delete on public.sessions;
create trigger trg_sessions_protect_booked_delete
  before delete on public.sessions
  for each row
  execute function public.protect_booked_session_delete();

-- 4. Locked RPC for safely updating a Session's capacity/schedule without violating booked_seats
create or replace function public.host_update_session(
  p_session_id uuid,
  p_capacity integer,
  p_starts_at timestamptz default null,
  p_ends_at timestamptz default null,
  p_status text default null
)
returns public.sessions
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_session public.sessions;
  v_next_starts timestamptz;
  v_next_ends timestamptz;
  v_next_status text;
begin
  select *
    into v_session
    from public.sessions
   where id = p_session_id
   for update;

  if not found then
    raise exception 'Session not found or access denied'
      using errcode = '42501';
  end if;

  if p_capacity is null or p_capacity < 1 then
    raise exception 'Session capacity must be at least 1'
      using errcode = '23514';
  end if;

  if p_capacity < v_session.booked_seats then
    raise exception 'Cannot reduce session capacity to % because % seat(s) are already booked',
      p_capacity, v_session.booked_seats
      using errcode = '23514';
  end if;

  v_next_starts := coalesce(p_starts_at, v_session.starts_at);
  v_next_ends := coalesce(p_ends_at, v_session.ends_at);
  if v_next_ends <= v_next_starts then
    raise exception 'Session end time must be after start time'
      using errcode = '23514';
  end if;

  if p_status is not null then
    v_next_status := p_status;
  elsif v_session.status = 'cancelled' then
    v_next_status := 'cancelled';
  elsif v_session.booked_seats >= p_capacity then
    v_next_status := 'full';
  else
    v_next_status := 'open';
  end if;

  update public.sessions
     set capacity = p_capacity,
         starts_at = v_next_starts,
         ends_at = v_next_ends,
         status = v_next_status
   where id = p_session_id
   returning * into v_session;

  return v_session;
end;
$$;

grant execute on function public.host_update_session(uuid, integer, timestamptz, timestamptz, text)
  to authenticated;
