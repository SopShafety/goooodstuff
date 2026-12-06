import { useEffect, useMemo, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  Lock,
  MessageSquare,
  Minus,
  Pencil,
  Phone,
  Plus,
  ShieldAlert,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import {
  formatDateShort,
  formatPrice,
} from '../data/activities';
import { useAppStore } from '../store/AppStoreContext';
import { useAuth } from '../store/AuthContext';
import { fetchPublishedListingBySlug } from '../services/listingsService';
import { createFreeBooking } from '../services/bookingsService';
import type { Listing, Session } from '../types';
import {
  createActivityNavState,
  getActivityOrigin,
} from '../utils/navigation';

function resolveInitialContact(
  dbContact: string | null | undefined,
  profileContact: string | undefined,
  profilePhone: string | undefined,
  isSupabaseConfigured: boolean
): string {
  const fromDb = dbContact?.trim();
  if (fromDb) return fromDb;
  const fromProfile = profileContact?.trim();
  if (fromProfile && !fromProfile.includes('@')) {
    return fromProfile;
  }
  if (!isSupabaseConfigured && profilePhone?.trim()) {
    return profilePhone.trim();
  }
  return '';
}

export default function BookingReviewPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const origin = getActivityOrigin(location.state);
  const {
    getActivity,
    listingsLoading,
    profile,
    createBooking,
    updateProfile,
    refreshPublicListings,
    showToast,
  } = useAppStore();
  const {
    isSupabaseConfigured,
    authLoading,
    user,
    dbProfile,
    refreshProfileAndStudio,
  } = useAuth();

  const storeActivity = getActivity(slug);
  const [liveActivity, setLiveActivity] = useState<Listing | null>(null);
  const [fetchingListing, setFetchingListing] = useState<boolean>(
    isSupabaseConfigured && !storeActivity
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !slug) {
      setLiveActivity(null);
      setFetchingListing(false);
      return;
    }

    let cancelled = false;
    setFetchingListing(!storeActivity);

    fetchPublishedListingBySlug(slug).then(({ listing }) => {
      if (cancelled) return;
      if (listing) {
        setLiveActivity(listing);
      }
      setFetchingListing(false);
    });

    return () => {
      cancelled = true;
    };
  }, [isSupabaseConfigured, slug, storeActivity]);

  const activity = liveActivity ?? storeActivity;
  const sessions = useMemo(
    () => (activity?.sessions ?? []).filter((s) => s.status !== 'cancelled'),
    [activity]
  );

  const selectedSession = useMemo<Session | null>(() => {
    if (sessions.length === 0) return null;
    const paramSessionId = searchParams.get('sessionId');
    if (paramSessionId) {
      const exact = sessions.find((s) => s.id === paramSessionId);
      if (exact) return exact;
    }
    const paramDate = searchParams.get('date');
    const paramTime = searchParams.get('time');
    if (paramDate && paramTime) {
      const matched = sessions.find(
        (s) => s.dateIso === paramDate && s.startTime === paramTime
      );
      if (matched) return matched;
    }
    return (
      sessions.find((s) => s.status === 'open' && s.remainingSeats > 0) ??
      sessions[0] ??
      null
    );
  }, [sessions, searchParams]);

  const selectedDate = useMemo(() => {
    if (selectedSession) return selectedSession.dateIso;
    if (!activity) return '';
    const d = searchParams.get('date');
    if (d && activity.slots[d]?.length) return d;
    return activity.defaultDate;
  }, [selectedSession, activity, searchParams]);

  const selectedTime = useMemo(() => {
    if (selectedSession) return selectedSession.startTime;
    if (!activity) return '';
    const t = searchParams.get('time');
    const slots = activity.slots[selectedDate] ?? [];
    if (t && slots.includes(t)) return t;
    return slots[0] ?? activity.defaultTime;
  }, [selectedSession, activity, searchParams, selectedDate]);

  const [adults, setAdults] = useState(() => {
    const parsed = Number.parseInt(searchParams.get('adults') ?? '1', 10);
    if (Number.isNaN(parsed)) return 1;
    const max = activity?.maxGroupSize ?? 8;
    return Math.max(0, Math.min(max, parsed));
  });

  const [youths, setYouths] = useState(() => {
    if (activity && !activity.youthAllowed) return 0;
    const raw = searchParams.get('youth') ?? searchParams.get('youths') ?? '0';
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) return 0;
    const max = activity?.maxGroupSize ?? 8;
    return Math.max(0, Math.min(max, parsed));
  });

  const [guestName, setGuestName] = useState(() => {
    return (
      searchParams.get('guestName')?.trim() ||
      dbProfile?.display_name?.trim() ||
      profile.name?.trim() ||
      ''
    );
  });

  const [guestContact, setGuestContact] = useState(() => {
    return (
      searchParams.get('guestContact')?.trim() ||
      resolveInitialContact(
        dbProfile?.contact_phone_or_line,
        profile.contact,
        profile.phone,
        isSupabaseConfigured
      )
    );
  });

  const [guestNote, setGuestNote] = useState(
    () => searchParams.get('guestNote') ?? ''
  );

  const [contactError, setContactError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Hydrate name & contact once auth profile loads if user hasn't typed yet
  useEffect(() => {
    const dbName = dbProfile?.display_name?.trim() || profile.name?.trim() || '';
    if (!guestName && dbName) {
      setGuestName(dbName);
    }
  }, [dbProfile?.display_name, profile.name, guestName]);

  useEffect(() => {
    const nextContact = resolveInitialContact(
      dbProfile?.contact_phone_or_line,
      profile.contact,
      profile.phone,
      isSupabaseConfigured
    );
    if (!guestContact && nextContact) {
      setGuestContact(nextContact);
    }
  }, [
    dbProfile?.contact_phone_or_line,
    profile.contact,
    profile.phone,
    isSupabaseConfigured,
    guestContact,
  ]);

  const maxGuests = useMemo(() => {
    if (!activity) return 8;
    if (selectedSession) {
      return Math.max(
        0,
        Math.min(activity.maxGroupSize, selectedSession.remainingSeats)
      );
    }
    return Math.max(1, activity.maxGroupSize);
  }, [activity, selectedSession]);

  // Clamp counts when live session remaining seats is smaller than initial URL params
  useEffect(() => {
    if (maxGuests < 1) return;
    const total = adults + youths;
    if (total > maxGuests) {
      const nextYouth = Math.min(youths, Math.max(0, maxGuests - 1));
      const nextAdults = Math.max(1, maxGuests - nextYouth);
      setYouths(nextYouth);
      setAdults(nextAdults);
    }
  }, [maxGuests, adults, youths]);

  if ((fetchingListing || listingsLoading) && !activity) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
        <p className="text-sm font-medium text-muted-foreground">
          Loading booking details…
        </p>
      </div>
    );
  }

  if (!activity) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <h1 className="gs-title text-3xl text-foreground">
          Listing not found
        </h1>
        <Link
          to="/discover"
          className="gs-btn mt-6 w-full max-w-[260px] bg-brand px-6 text-brand-foreground"
        >
          Back to Discover
        </Link>
      </div>
    );
  }

  const safeAdults = adults + youths === 0 ? 1 : adults;
  const totalGuests = safeAdults + youths;
  const isFreeListing = activity.price === 0;
  const adultTotal = safeAdults * activity.price;
  const youthTotal = youths * (isFreeListing ? 0 : activity.youthPrice);
  const total = adultTotal + youthTotal;

  const isSessionSoldOut = Boolean(
    selectedSession &&
      (selectedSession.status !== 'open' || selectedSession.remainingSeats <= 0)
  );
  const requiresSignIn = isSupabaseConfigured && !authLoading && !user;
  const currentUrl = `${location.pathname}${location.search}`;
  const loginRedirectUrl = `/login?redirect=${encodeURIComponent(currentUrl)}`;

  const isNonRefundable = activity.cancellationPolicyCode === 'non_refundable';
  const cancellationCopy = isNonRefundable
    ? 'Non-refundable booking. Once confirmed, this booking cannot be refunded.'
    : 'Free cancellation up to 24 hours before start time. After that the booking is non-refundable.';

  const editParams = new URLSearchParams({
    date: selectedDate,
    time: selectedTime,
    adults: String(safeAdults),
    youth: String(youths),
  });
  if (selectedSession) {
    editParams.set('sessionId', selectedSession.id);
  }

  const handleConfirmFreeBooking = async () => {
    const trimmedContact = guestContact.trim();
    if (!trimmedContact) {
      setContactError('Please enter your Thai phone number or LINE ID so the Host can reach you.');
      return;
    }
    setContactError(null);
    setSubmitError(null);

    const resolvedName =
      guestName.trim() ||
      dbProfile?.display_name?.trim() ||
      profile.name?.trim() ||
      'Guest';
    const trimmedNote = guestNote.trim();

    if (isSupabaseConfigured) {
      if (!user) {
        navigate(loginRedirectUrl, { state: { from: currentUrl } });
        return;
      }
      if (!selectedSession) {
        setSubmitError('Please select an upcoming session before confirming.');
        return;
      }

      setSubmitting(true);
      const { booking, error } = await createFreeBooking({
        sessionId: selectedSession.id,
        adults: safeAdults,
        youths,
        guestName: resolvedName,
        guestContact: trimmedContact,
        guestNote: trimmedNote || null,
      });
      setSubmitting(false);

      if (error || !booking) {
        setSubmitError(
          error ?? 'Unable to confirm your booking right now. Please try again.'
        );
        // Refresh listing so seat counts stay accurate if sold out concurrently
        if (slug) {
          const { listing } = await fetchPublishedListingBySlug(slug);
          if (listing) setLiveActivity(listing);
        }
        return;
      }

      updateProfile({
        name: resolvedName,
        contact: trimmedContact,
      });
      void refreshProfileAndStudio();
      void refreshPublicListings();
      showToast('Booking confirmed! Your Ticket is ready.');
      navigate(`/booking/${booking.id}/ticket`, { replace: true });
      return;
    }

    // Local preview fallback when Supabase env vars are absent
    const created = createBooking({
      activitySlug: activity.slug,
      activityTitle: activity.title,
      activityImage: activity.images[0]?.url ?? '',
      category: activity.category,
      customCategoryLabel: activity.customCategoryLabel,
      neighborhood: activity.neighborhood,
      meetingPoint: activity.meetingPoint,
      hostName: activity.hostName,
      date: selectedDate,
      time: selectedTime,
      durationLabel: activity.durationLabel,
      adults: safeAdults,
      youths,
      unitAdultPrice: 0,
      unitYouthPrice: 0,
      totalPrice: 0,
      guestName: resolvedName,
      guestContact: trimmedContact,
      guestNote: trimmedNote || undefined,
      notes: trimmedNote || undefined,
      paymentMethod: 'promptpay',
    });
    updateProfile({ contact: trimmedContact });
    showToast('Booking confirmed! Your Ticket is ready.');
    navigate(`/booking/${created.id}/ticket`, { replace: true });
  };

  const handleProceedToPayment = () => {
    const trimmedContact = guestContact.trim();
    if (!trimmedContact) {
      setContactError('Please enter your Thai phone number or LINE ID so the Host can reach you.');
      return;
    }
    setContactError(null);
    setSubmitError(null);

    const payParams = new URLSearchParams({
      date: selectedDate,
      time: selectedTime,
      adults: String(safeAdults),
      youth: String(youths),
      guestContact: trimmedContact,
    });
    if (selectedSession) {
      payParams.set('sessionId', selectedSession.id);
    }
    if (guestNote.trim()) {
      payParams.set('guestNote', guestNote.trim());
    }
    if (guestName.trim()) {
      payParams.set('guestName', guestName.trim());
    }

    navigate(`/listings/${activity.slug}/pay?${payParams.toString()}`, {
      state: createActivityNavState(origin),
    });
  };

  const handlePrimaryCta = () => {
    if (requiresSignIn) {
      navigate(loginRedirectUrl, { state: { from: currentUrl } });
      return;
    }
    if (isFreeListing) {
      void handleConfirmFreeBooking();
      return;
    }
    handleProceedToPayment();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      {/* Centered header */}
      <header className="relative flex shrink-0 items-center justify-center px-5 pb-3 pt-5">
        <button
          type="button"
          onClick={() =>
            navigate(`/listings/${activity.slug}/book?${editParams.toString()}`, {
              replace: true,
              state: createActivityNavState(origin),
            })
          }
          aria-label="Back to date selection"
          className="absolute left-5 flex h-10 w-10 items-center justify-center rounded-full text-foreground transition hover:bg-secondary active:scale-95"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="gs-title text-[26px] text-foreground">Review Booking</h1>
      </header>

      {/* Scrollable content */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-8 pt-2">
        {requiresSignIn && (
          <div className="flex items-start gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-2xs">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground">
              <Lock size={15} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-bold text-foreground">
                Sign in to confirm your booking
              </p>
              <p className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">
                Your Ticket will be saved to your account so you can access it anytime.
              </p>
            </div>
          </div>
        )}

        {/* Listing summary card */}
        <section className="rounded-3xl border border-border bg-card p-4">
          <div className="flex items-center gap-3.5">
            <img
              src={activity.images[0]?.url}
              alt={activity.title}
              className="h-16 w-16 shrink-0 rounded-2xl object-cover"
            />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-[16px] font-bold text-foreground">
                {activity.title}
              </h2>
              <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
                {activity.hostName} · {activity.meetingPoint}
              </p>
              <p className="mt-1 text-[14px] font-bold text-foreground">
                {formatPrice(activity.price)}{' '}
                {!isFreeListing && (
                  <span className="text-xs font-medium text-muted-foreground">
                    / adult
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="my-3.5 border-t border-border" />

          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-bold text-foreground">
                {formatDateShort(selectedDate)} · {selectedTime}
              </p>
              {selectedSession && (
                <p
                  className={`mt-0.5 text-[12px] font-semibold ${
                    isSessionSoldOut ? 'text-destructive' : 'text-muted-foreground'
                  }`}
                >
                  {isSessionSoldOut
                    ? 'Sold out'
                    : `${selectedSession.remainingSeats} ${
                        selectedSession.remainingSeats === 1 ? 'seat' : 'seats'
                      } left`}
                </p>
              )}
            </div>
            <Link
              to={`/listings/${activity.slug}/book?${editParams.toString()}`}
              state={createActivityNavState(origin)}
              replace
              className="inline-flex items-center gap-1.5 text-[13px] font-bold text-foreground underline underline-offset-4 transition hover:opacity-75"
            >
              <Pencil size={13} aria-hidden="true" />
              Edit
            </Link>
          </div>
        </section>

        {/* Guests breakdown */}
        <section aria-label="Guests">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[15px] font-bold text-foreground">Guests</h2>
            <span className="text-xs font-medium text-muted-foreground">
              {totalGuests} / {Math.max(1, maxGuests)} max
            </span>
          </div>

          <div className="mt-3 space-y-4 rounded-3xl border border-border bg-card px-4 py-4">
            {/* Adult row */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[15px] font-bold text-foreground">
                  Adult (18+)
                </p>
                <p className="text-[13px] text-muted-foreground">
                  {isFreeListing ? 'Free' : `${formatPrice(activity.price)} each`}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setAdults((a) => (a + youths > 1 && a > 0 ? a - 1 : a))
                  }
                  disabled={safeAdults <= 0 || totalGuests <= 1 || isSessionSoldOut}
                  aria-label="Decrease adults"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-foreground transition hover:bg-border/70 active:scale-95 disabled:opacity-35"
                >
                  <Minus size={16} />
                </button>
                <span
                  className="min-w-[1.5rem] text-center text-[16px] font-bold tabular-nums text-foreground"
                  aria-live="polite"
                >
                  {safeAdults}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setAdults((a) => (totalGuests < maxGuests ? a + 1 : a))
                  }
                  disabled={totalGuests >= maxGuests || isSessionSoldOut}
                  aria-label="Increase adults"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-foreground transition hover:bg-border/70 active:scale-95 disabled:opacity-35"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            {/* Youth row */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[15px] font-bold text-foreground">
                  Youth (8–17)
                </p>
                <p className="text-[13px] text-muted-foreground">
                  {activity.youthAllowed
                    ? isFreeListing
                      ? 'Free'
                      : `${formatPrice(activity.youthPrice)} each`
                    : activity.youthNote ?? 'Adults only'}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setYouths((y) => (safeAdults + y > 1 && y > 0 ? y - 1 : y))
                  }
                  disabled={
                    !activity.youthAllowed ||
                    youths <= 0 ||
                    totalGuests <= 1 ||
                    isSessionSoldOut
                  }
                  aria-label="Decrease youth"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-foreground transition hover:bg-border/70 active:scale-95 disabled:opacity-35"
                >
                  <Minus size={16} />
                </button>
                <span
                  className="min-w-[1.5rem] text-center text-[16px] font-bold tabular-nums text-foreground"
                  aria-live="polite"
                >
                  {youths}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setYouths((y) => (totalGuests < maxGuests ? y + 1 : y))
                  }
                  disabled={
                    !activity.youthAllowed ||
                    totalGuests >= maxGuests ||
                    isSessionSoldOut
                  }
                  aria-label="Increase youth"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-foreground transition hover:bg-border/70 active:scale-95 disabled:opacity-35"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Guest contact details & note */}
        <section aria-label="Guest details" className="space-y-3">
          <h2 className="text-[15px] font-bold text-foreground">
            Your contact details
          </h2>

          <div className="space-y-3.5 rounded-3xl border border-border bg-card p-4">
            <div>
              <label
                htmlFor="booking-guest-name"
                className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-bold text-foreground"
              >
                <UserIcon size={13} aria-hidden="true" />
                Guest name
              </label>
              <input
                id="booking-guest-name"
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Your name for the guest list"
                className="h-11 w-full rounded-2xl border border-border bg-white px-3.5 text-[14px] font-medium text-foreground placeholder:text-muted-foreground/75 transition focus:border-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/10"
              />
            </div>

            <div>
              <label
                htmlFor="booking-guest-contact"
                className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-bold text-foreground"
              >
                <Phone size={13} aria-hidden="true" />
                Thai Phone Number or LINE ID{' '}
                <span className="text-destructive" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="booking-guest-contact"
                type="text"
                required
                value={guestContact}
                onChange={(e) => {
                  setGuestContact(e.target.value);
                  if (contactError) setContactError(null);
                }}
                placeholder="081-234-5678 or @yourlineid"
                aria-invalid={Boolean(contactError)}
                aria-describedby={
                  contactError ? 'booking-contact-error' : 'booking-contact-hint'
                }
                className={`h-11 w-full rounded-2xl border bg-white px-3.5 text-[14px] font-medium text-foreground placeholder:text-muted-foreground/75 transition focus:outline-none focus:ring-2 ${
                  contactError
                    ? 'border-destructive focus:border-destructive focus:ring-destructive/15'
                    : 'border-border focus:border-[var(--ink)] focus:ring-[var(--ink)]/10'
                }`}
              />
              {contactError ? (
                <p
                  id="booking-contact-error"
                  role="alert"
                  className="mt-1.5 text-[12px] font-medium text-destructive"
                >
                  {contactError}
                </p>
              ) : (
                <p
                  id="booking-contact-hint"
                  className="mt-1 text-[11.5px] text-muted-foreground"
                >
                  Shared only with {activity.hostName} for session updates or directions.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="booking-guest-note"
                className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-bold text-foreground"
              >
                <MessageSquare size={13} aria-hidden="true" />
                Note for the Host{' '}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </label>
              <textarea
                id="booking-guest-note"
                rows={2}
                maxLength={280}
                value={guestNote}
                onChange={(e) => setGuestNote(e.target.value)}
                placeholder="Dietary notes, skill level, or anything the Host should know"
                className="w-full resize-none rounded-2xl border border-border bg-white px-3.5 py-2.5 text-[14px] font-medium text-foreground placeholder:text-muted-foreground/75 transition focus:border-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/10"
              />
            </div>
          </div>
        </section>

        {/* Price summary card */}
        <section className="rounded-3xl border border-border bg-card px-4 py-4">
          <div className="space-y-2 text-[14px]">
            {youths > 0 && (
              <>
                {safeAdults > 0 && (
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>Adult × {safeAdults}</span>
                    <span className="font-medium tabular-nums">
                      {formatPrice(adultTotal)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>Youth × {youths}</span>
                  <span className="font-medium tabular-nums">
                    {formatPrice(youthTotal)}
                  </span>
                </div>
              </>
            )}
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="font-medium tabular-nums">
                {formatPrice(total)}
              </span>
            </div>
          </div>

          <div className="my-3 border-t border-border" />

          <div className="flex items-center justify-between">
            <span className="text-[16px] font-bold text-foreground">Total</span>
            <span className="text-[19px] font-bold tabular-nums text-foreground">
              {formatPrice(total)}
            </span>
          </div>

          {isFreeListing && (
            <p className="mt-2 text-[12px] font-medium text-muted-foreground">
              No payment required — your Ticket is issued immediately upon confirmation.
            </p>
          )}
        </section>

        {/* Cancellation Policy banner */}
        <div
          className={`flex items-start gap-3 rounded-2xl px-4 py-3.5 ${
            isNonRefundable
              ? 'border border-amber-500/25 bg-amber-500/10'
              : 'bg-secondary'
          }`}
        >
          {isNonRefundable ? (
            <ShieldAlert
              size={18}
              className="mt-0.5 shrink-0 text-amber-800"
              aria-hidden="true"
            />
          ) : (
            <ShieldCheck
              size={18}
              className="mt-0.5 shrink-0 text-foreground"
              aria-hidden="true"
            />
          )}
          <div className="min-w-0">
            <p className="text-[12px] font-bold uppercase tracking-wider text-foreground/75">
              Cancellation Policy
            </p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-foreground/85">
              {cancellationCopy}
            </p>
          </div>
        </div>

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/8 px-4 py-3 text-[13px] font-medium text-destructive"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}
      </div>

      {/* Sticky bottom CTA */}
      <div className="shrink-0 border-t border-border bg-background/95 px-5 py-3.5 backdrop-blur-md">
        <button
          type="button"
          disabled={submitting || (!requiresSignIn && isSessionSoldOut)}
          onClick={handlePrimaryCta}
          className="gs-btn w-full bg-brand px-6 text-brand-foreground shadow-sm hover:brightness-[0.98] disabled:opacity-55"
        >
          {submitting ? (
            <>
              <Loader2 size={17} className="animate-spin" aria-hidden="true" />
              <span>CONFIRMING…</span>
            </>
          ) : requiresSignIn ? (
            'SIGN IN TO BOOK'
          ) : isSessionSoldOut ? (
            'SESSION SOLD OUT'
          ) : isFreeListing ? (
            'CONFIRM FREE BOOKING'
          ) : (
            'PROCEED TO PAYMENT'
          )}
        </button>
      </div>
    </div>
  );
}
