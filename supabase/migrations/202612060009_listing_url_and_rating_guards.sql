-- #58 and #59: only safe image URLs on Listings, and Listing ratings change only through verified Reviews.

-- 1. Safe image URLs (#58)
create or replace function public.is_safe_listing_image_url(p_url text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select p_url ~ '^https://[^\s]+$'
      or p_url ~ '^http://(localhost|127\.0\.0\.1)(:[0-9]+)?/[^\s]*$'
      or p_url ~ '^/[^/\s][^\s]*$';
$$;

create or replace function public.listing_image_urls_are_safe(p_images jsonb)
returns boolean
language sql
immutable
set search_path = public
as $$
  select coalesce(
    bool_and(
      jsonb_typeof(img) = 'object'
      and jsonb_typeof(img -> 'url') = 'string'
      and public.is_safe_listing_image_url(img ->> 'url')
    ),
    true
  )
  from jsonb_array_elements(
    case when jsonb_typeof(p_images) = 'array' then p_images else '[]'::jsonb end
  ) as img;
$$;

-- Pausing in the same update keeps the publish gate from blocking the cleanup of unsafe QR URLs.
update public.listings
   set promptpay_qr_url = null,
       status = 'paused'
 where promptpay_qr_url is not null
   and btrim(promptpay_qr_url) <> ''
   and promptpay_qr_url !~ '^https://[^\s]+$'
   and promptpay_qr_url !~ '^http://(localhost|127\.0\.0\.1)(:[0-9]+)?/[^\s]*$';

update public.listings l
   set images = coalesce(
         (
           select jsonb_agg(img)
             from jsonb_array_elements(l.images) as img
            where public.listing_image_urls_are_safe(jsonb_build_array(img))
         ),
         '[]'::jsonb
       )
 where not public.listing_image_urls_are_safe(l.images);

alter table public.listings
  drop constraint if exists listings_promptpay_qr_url_safe;
-- A blank value stays allowed, so the publish gate (not this check) reports a missing QR.
alter table public.listings
  add constraint listings_promptpay_qr_url_safe
  check (
    promptpay_qr_url is null
    or btrim(promptpay_qr_url) = ''
    or promptpay_qr_url ~ '^https://[^\s]+$'
    or promptpay_qr_url ~ '^http://(localhost|127\.0\.0\.1)(:[0-9]+)?/[^\s]*$'
  );

alter table public.listings
  drop constraint if exists listings_images_safe_urls;
alter table public.listings
  add constraint listings_images_safe_urls
  check (public.listing_image_urls_are_safe(images));

-- 2. Rating columns are server-computed (#59)
create or replace function public.guard_listing_rating_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Seeds and admin tools run as the service role or a database owner; recompute_listing_rating runs inside the reviews trigger.
  if coalesce(auth.role(), '') = 'service_role'
     or current_user in ('postgres', 'supabase_admin')
     or pg_trigger_depth() > 1 then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.rating_avg := 0;
    new.review_count := 0;
  else
    new.rating_avg := old.rating_avg;
    new.review_count := old.review_count;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_listings_guard_rating_columns on public.listings;
create trigger trg_listings_guard_rating_columns
  before insert or update on public.listings
  for each row
  execute function public.guard_listing_rating_columns();
