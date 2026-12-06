import { useEffect, useMemo, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { ArrowLeft, Loader2, Lock, Minus, Plus } from 'lucide-react';
import {
  formatDateShort,
  formatPrice,
} from '../data/activities';
import { useAppStore } from '../store/AppStoreContext';
import { useAuth } from '../store/AuthContext';
import { fetchPublishedListingBySlug } from '../services/listingsService';
import { BookingCalendar } from '../components/booking/BookingCalendar';
import type { Listing, Session } from '../types';
import {
  createActivityNavState,
  getActivityOrigin,
} from '../utils/navigation';

function isSessionOpen(session: Session): boolean {
  return session.status === 'open' && session.remainingSeats > 0;
}

export default function BookingDatePage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const origin = getActivityOrigin(location.state);
  const { getActivity, listingsLoading } = useAppStore();
  const { isSupabaseConfigured, authLoading, user } = useAuth();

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
  const hasLiveSessions = sessions.length > 0;

  const availableDateKeys = useMemo(() => {
    if (!activity) return [];
    if (hasLiveSessions) {
      return Array.from(new Set(sessions.map((s) => s.dateIso))).sort();
    }
    return Object.keys(activity.slots)
      .filter((d) => activity.slots[d]?.length > 0)
      .sort();
  }, [activity, hasLiveSessions, sessions]);

  const initialSession = useMemo<Session | null>(() => {
    if (!hasLiveSessions) return null;
    const paramSessionId = searchParams.get('sessionId');
    if (paramSessionId) {
      const matched = sessions.find((s) => s.id === paramSessionId);
      if (matched) return matched;
    }

    const paramDate = searchParams.get('date');
    const paramTime = searchParams.get('time');
    if (paramDate && paramTime) {
      const exact = sessions.find(
        (s) => s.dateIso === paramDate && s.startTime === paramTime
      );
      if (exact) return exact;
    }
    if (paramDate) {
      const onDateOpen = sessions.find(
        (s) => s.dateIso === paramDate && isSessionOpen(s)
      );
      if (onDateOpen) return onDateOpen;
      const onDateAny = sessions.find((s) => s.dateIso === paramDate);
      if (onDateAny) return onDateAny;
    }

    const firstOpen = sessions.find(isSessionOpen);
    return firstOpen ?? sessions[0] ?? null;
  }, [hasLiveSessions, sessions, searchParams]);

  const initialDate = useMemo(() => {
    if (!activity) return '';
    if (initialSession) return initialSession.dateIso;

    const paramDate = searchParams.get('date');
    if (paramDate && activity.slots[paramDate]?.length) {
      return paramDate;
    }
    if (activity.slots[activity.defaultDate]?.length) {
      return activity.defaultDate;
    }
    return availableDateKeys[0] ?? '';
  }, [activity, initialSession, searchParams, availableDateKeys]);

  const initialTime = useMemo(() => {
    if (!activity || !initialDate) return '';
    if (initialSession) return initialSession.startTime;

    const slotsForDate = activity.slots[initialDate] ?? [];
    const paramTime = searchParams.get('time');
    if (paramTime && slotsForDate.includes(paramTime)) {
      return paramTime;
    }
    if (
      initialDate === activity.defaultDate &&
      slotsForDate.includes(activity.defaultTime)
    ) {
      return activity.defaultTime;
    }
    return slotsForDate[0] ?? '';
  }, [activity, initialDate, initialSession, searchParams]);

  const initialYouth = useMemo(() => {
    if (!activity || !activity.youthAllowed) return 0;
    const raw = Number.parseInt(
      searchParams.get('youth') ?? searchParams.get('youths') ?? '0',
      10
    );
    if (Number.isNaN(raw)) return 0;
    return Math.max(0, Math.min(activity.maxGroupSize, raw));
  }, [activity, searchParams]);

  const initialAdults = useMemo(() => {
    if (!activity) return 1;
    const rawParam = searchParams.get('adults');
    if (rawParam === null) return 1;
    const raw = Number.parseInt(rawParam, 10);
    if (Number.isNaN(raw)) return 1;
    return Math.max(0, Math.min(activity.maxGroupSize, raw));
  }, [activity, searchParams]);

  const initialPeople = useMemo(() => {
    if (!activity) return 1;
    const combined = initialAdults + initialYouth;
    const maxCap =
      initialSession && isSessionOpen(initialSession)
        ? Math.min(activity.maxGroupSize, initialSession.remainingSeats)
        : activity.maxGroupSize;
    if (combined <= 0) return 1;
    return Math.max(1, Math.min(Math.max(1, maxCap), combined));
  }, [activity, initialAdults, initialYouth, initialSession]);

  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedTime, setSelectedTime] = useState(initialTime);
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    initialSession?.id ?? ''
  );
  const [people, setPeople] = useState(initialPeople);

  useEffect(() => {
    setSelectedDate(initialDate);
    setSelectedTime(initialTime);
    setSelectedSessionId(initialSession?.id ?? '');
    setPeople(initialPeople);
  }, [initialDate, initialTime, initialSession?.id, initialPeople]);

  const sessionsForDate = useMemo(
    () =>
      hasLiveSessions
        ? sessions.filter((s) => s.dateIso === selectedDate)
        : [],
    [hasLiveSessions, sessions, selectedDate]
  );

  const selectedSession = useMemo<Session | null>(() => {
    if (!hasLiveSessions) return null;
    if (selectedSessionId) {
      const byId = sessions.find((s) => s.id === selectedSessionId);
      if (byId) return byId;
    }
    return (
      sessionsForDate.find(
        (s) => s.startTime === selectedTime && isSessionOpen(s)
      ) ??
      sessionsForDate.find(isSessionOpen) ??
      sessionsForDate[0] ??
      null
    );
  }, [hasLiveSessions, sessions, selectedSessionId, sessionsForDate, selectedTime]);

  const maxSelectableSeats = useMemo(() => {
    if (!activity) return 1;
    if (selectedSession) {
      if (!isSessionOpen(selectedSession)) return 0;
      return Math.max(
        1,
        Math.min(activity.maxGroupSize, selectedSession.remainingSeats)
      );
    }
    return Math.max(1, activity.maxGroupSize);
  }, [activity, selectedSession]);

  // Clamp participant count whenever selected session's remaining capacity drops
  useEffect(() => {
    if (maxSelectableSeats >= 1 && people > maxSelectableSeats) {
      setPeople(maxSelectableSeats);
    }
  }, [maxSelectableSeats, people]);

  if ((fetchingListing || listingsLoading) && !activity) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
        <p className="text-sm font-medium text-muted-foreground">
          Loading upcoming sessions…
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
        <p className="mt-2 text-sm text-muted-foreground">
          We couldn&apos;t find this listing to schedule a booking.
        </p>
        <Link
          to="/discover"
          className="gs-btn mt-6 w-full max-w-[260px] bg-brand px-6 text-brand-foreground"
        >
          Back to Discover
        </Link>
      </div>
    );
  }

  const timeSlots = activity.slots[selectedDate] ?? [];
  const requiresSignIn = isSupabaseConfigured && !authLoading && !user;
  const currentUrl = `${location.pathname}${location.search}`;
  const loginRedirectUrl = `/login?redirect=${encodeURIComponent(currentUrl)}`;

  const handleSelectDate = (isoDate: string) => {
    setSelectedDate(isoDate);
    if (hasLiveSessions) {
      const nextSessions = sessions.filter((s) => s.dateIso === isoDate);
      const preferred = nextSessions.find(isSessionOpen) ?? nextSessions[0] ?? null;
      setSelectedSessionId(preferred?.id ?? '');
      setSelectedTime(preferred?.startTime ?? '');
      return;
    }

    const nextSlots = activity.slots[isoDate] ?? [];
    if (!nextSlots.includes(selectedTime)) {
      setSelectedTime(nextSlots[0] ?? '');
    }
  };

  const handleSelectSession = (session: Session) => {
    if (!isSessionOpen(session)) return;
    setSelectedSessionId(session.id);
    setSelectedDate(session.dateIso);
    setSelectedTime(session.startTime);
  };

  const total = activity.price * people;
  const hasBookableSelection = hasLiveSessions
    ? Boolean(selectedSession && isSessionOpen(selectedSession))
    : Boolean(selectedDate && selectedTime);
  const canContinue = hasBookableSelection && people >= 1 && people <= maxSelectableSeats;

  const handleContinue = () => {
    if (requiresSignIn) {
      navigate(loginRedirectUrl, { state: { from: currentUrl } });
      return;
    }
    if (!canContinue) return;

    const preservedYouth = Math.min(
      initialYouth,
      initialAdults > 0 ? Math.max(0, people - 1) : people
    );
    const nextAdults = people - preservedYouth;
    const qs = new URLSearchParams({
      date: selectedSession?.dateIso ?? selectedDate,
      time: selectedSession?.startTime ?? selectedTime,
      adults: String(nextAdults),
      youth: String(preservedYouth),
    });
    if (selectedSession) {
      qs.set('sessionId', selectedSession.id);
    }
    navigate(`/listings/${activity.slug}/review?${qs.toString()}`, {
      state: createActivityNavState(origin),
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      {/* Header */}
      <header className="flex shrink-0 items-center gap-3.5 px-5 pb-3 pt-5">
        <button
          type="button"
          onClick={() =>
            navigate(`/listings/${activity.slug}`, {
              replace: true,
              state: createActivityNavState(origin),
            })
          }
          aria-label="Back to listing details"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:bg-secondary active:scale-95"
        >
          <ArrowLeft size={18} />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="gs-title text-[26px] leading-none text-foreground">
            Select date &amp; time
          </h1>
          <p className="mt-1 truncate text-[13px] font-medium text-muted-foreground">
            {activity.title}
          </p>
        </div>
      </header>

      {/* Scrollable body */}
      <div className="flex-1 space-y-6 overflow-y-auto px-5 pb-8 pt-3">
        {requiresSignIn && (
          <div className="flex items-start gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-2xs">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground">
              <Lock size={15} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-bold text-foreground">
                Sign in to book your seats
              </p>
              <p className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">
                You&apos;ll need a Goooodstuff account to confirm your booking and receive your Ticket.
              </p>
              <Link
                to={loginRedirectUrl}
                state={{ from: currentUrl }}
                className="mt-2 inline-flex text-[12.5px] font-bold text-foreground underline decoration-[var(--brand)] decoration-2 underline-offset-4"
              >
                Sign in now →
              </Link>
            </div>
          </div>
        )}

        <BookingCalendar
          slots={activity.slots}
          sessions={hasLiveSessions ? sessions : undefined}
          selectedDate={selectedDate}
          onSelectDate={handleSelectDate}
        />

        {/* Available times */}
        <section aria-label="Available times">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[15px] font-bold text-foreground">
              Available times
            </h2>
            {selectedDate && (
              <span className="text-xs font-medium text-muted-foreground">
                {formatDateShort(selectedDate)} · ICT
              </span>
            )}
          </div>

          {hasLiveSessions ? (
            sessionsForDate.length === 0 ? (
              <p className="mt-3 rounded-2xl border border-border bg-card px-4 py-3 text-[13px] text-muted-foreground">
                No upcoming sessions on this date. Pick a highlighted day on the calendar.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2.5">
                {sessionsForDate.map((session) => {
                  const open = isSessionOpen(session);
                  const active = open && selectedSession?.id === session.id;
                  const seatsText = !open
                    ? 'Sold out'
                    : session.remainingSeats === 1
                      ? '1 seat left'
                      : `${session.remainingSeats} seats left`;

                  return (
                    <button
                      key={session.id}
                      type="button"
                      disabled={!open}
                      onClick={() => handleSelectSession(session)}
                      aria-pressed={active}
                      className={`flex flex-col items-start rounded-2xl border px-4 py-2.5 text-left transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-55 ${
                        active
                          ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                          : open
                            ? 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
                            : 'border-border/70 bg-secondary/70 text-muted-foreground'
                      }`}
                    >
                      <span className="text-[14px] font-bold leading-tight">
                        {session.startTime}
                      </span>
                      <span
                        className={`mt-0.5 text-[11px] font-semibold ${
                          active
                            ? 'text-[var(--brand)]'
                            : !open
                              ? 'text-destructive'
                              : session.remainingSeats <= 2
                                ? 'text-amber-700'
                                : 'text-muted-foreground'
                        }`}
                      >
                        {seatsText}
                      </span>
                    </button>
                  );
                })}
              </div>
            )
          ) : (
            <div className="mt-3 flex flex-wrap gap-2.5">
              {timeSlots.map((slot) => {
                const active = slot === selectedTime;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSelectedTime(slot)}
                    aria-pressed={active}
                    className={`rounded-full border px-5 py-2.5 text-[14px] font-bold transition active:scale-95 ${
                      active
                        ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                        : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Guests / Participants */}
        <section aria-label="Participants">
          <h2 className="text-[15px] font-bold text-foreground">
            Guests
          </h2>
          <div className="mt-3 flex items-center justify-between rounded-3xl border border-border bg-card px-4 py-4">
            <div>
              <p className="text-[15px] font-bold text-foreground">People</p>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                {selectedSession
                  ? isSessionOpen(selectedSession)
                    ? `${selectedSession.remainingSeats} ${
                        selectedSession.remainingSeats === 1 ? 'seat' : 'seats'
                      } left · ${activity.groupSizeLabel.toLowerCase()}`
                    : 'This session is sold out'
                  : `Small group · ${activity.groupSizeLabel.toLowerCase()}`}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPeople((p) => Math.max(1, p - 1))}
                disabled={people <= 1 || maxSelectableSeats < 1}
                aria-label="Decrease guests"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-foreground transition hover:bg-secondary active:scale-95 disabled:opacity-35"
              >
                <Minus size={16} />
              </button>
              <span
                className="min-w-[1.5rem] text-center text-[16px] font-bold tabular-nums text-foreground"
                aria-live="polite"
              >
                {people}
              </span>
              <button
                type="button"
                onClick={() =>
                  setPeople((p) => Math.min(maxSelectableSeats, p + 1))
                }
                disabled={people >= maxSelectableSeats || maxSelectableSeats < 1}
                aria-label="Increase guests"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-foreground transition hover:bg-secondary active:scale-95 disabled:opacity-35"
              >
                <Plus size={16} />
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Sticky bottom bar */}
      <div className="shrink-0 border-t border-border bg-background/95 px-5 py-3.5 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <div className="min-w-0 shrink-0">
            <p className="text-[20px] font-bold leading-tight text-foreground">
              {formatPrice(total)}
            </p>
            <p className="mt-0.5 text-xs font-medium text-muted-foreground">
              {selectedDate ? formatDateShort(selectedDate) : 'Select date'}
              {selectedTime ? ` · ${selectedTime}` : ''} · {people}{' '}
              {people === 1 ? 'person' : 'people'}
            </p>
          </div>
          <button
            type="button"
            disabled={!requiresSignIn && !canContinue}
            onClick={handleContinue}
            className="gs-btn flex-1 bg-brand px-6 text-brand-foreground shadow-sm hover:brightness-[0.98] disabled:opacity-50"
          >
            {requiresSignIn ? 'SIGN IN TO CONTINUE' : 'CONTINUE'}
          </button>
        </div>
      </div>
    </div>
  );
}
