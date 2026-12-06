import { useEffect, useMemo, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { ArrowLeft, Minus, Plus } from 'lucide-react';
import {
  formatDateShort,
  formatPrice,
} from '../data/activities';
import { useAppStore } from '../store/AppStoreContext';
import { BookingCalendar } from '../components/booking/BookingCalendar';
import {
  createActivityNavState,
  getActivityOrigin,
} from '../utils/navigation';

export default function BookingDatePage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const origin = getActivityOrigin(location.state);
  const { getActivity } = useAppStore();

  const activity = getActivity(slug);

  const availableDateKeys = useMemo(() => {
    if (!activity) return [];
    return Object.keys(activity.slots)
      .filter((d) => activity.slots[d]?.length > 0)
      .sort();
  }, [activity]);

  const initialDate = useMemo(() => {
    if (!activity) return '';
    const paramDate = searchParams.get('date');
    if (paramDate && activity.slots[paramDate]?.length) {
      return paramDate;
    }
    if (activity.slots[activity.defaultDate]?.length) {
      return activity.defaultDate;
    }
    return availableDateKeys[0] ?? '';
  }, [activity, searchParams, availableDateKeys]);

  const initialTime = useMemo(() => {
    if (!activity || !initialDate) return '';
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
  }, [activity, initialDate, searchParams]);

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
    if (combined <= 0) return 1;
    return Math.max(1, Math.min(activity.maxGroupSize, combined));
  }, [activity, initialAdults, initialYouth]);

  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedTime, setSelectedTime] = useState(initialTime);
  const [people, setPeople] = useState(initialPeople);

  // Sync if slug changes
  useEffect(() => {
    setSelectedDate(initialDate);
    setSelectedTime(initialTime);
    setPeople(initialPeople);
  }, [initialDate, initialTime, initialPeople]);

  if (!activity) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <h1 className="gs-title text-3xl text-foreground">
          Activity not found
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          We couldn&apos;t find this activity to schedule a booking.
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

  const handleSelectDate = (isoDate: string) => {
    setSelectedDate(isoDate);
    const nextSlots = activity.slots[isoDate] ?? [];
    if (!nextSlots.includes(selectedTime)) {
      setSelectedTime(nextSlots[0] ?? '');
    }
  };

  const total = activity.price * people;
  const canContinue = Boolean(selectedDate && selectedTime && people >= 1);

  const handleContinue = () => {
    if (!canContinue) return;
    const preservedYouth = Math.min(
      initialYouth,
      initialAdults > 0 ? Math.max(0, people - 1) : people
    );
    const nextAdults = people - preservedYouth;
    const qs = new URLSearchParams({
      date: selectedDate,
      time: selectedTime,
      adults: String(nextAdults),
      youth: String(preservedYouth),
    });
    navigate(`/activity/${activity.slug}/review?${qs.toString()}`, {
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
            navigate(`/activity/${activity.slug}`, {
              replace: true,
              state: createActivityNavState(origin),
            })
          }
          aria-label="Back to activity details"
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
        <BookingCalendar
          slots={activity.slots}
          selectedDate={selectedDate}
          onSelectDate={handleSelectDate}
        />

        {/* Available times */}
        <section aria-label="Available times">
          <h2 className="text-[15px] font-bold text-foreground">
            Available times
          </h2>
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
        </section>

        {/* Participants */}
        <section aria-label="Participants">
          <h2 className="text-[15px] font-bold text-foreground">
            Participants
          </h2>
          <div className="mt-3 flex items-center justify-between rounded-3xl border border-border bg-card px-4 py-4">
            <div>
              <p className="text-[15px] font-bold text-foreground">People</p>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                Small group · {activity.groupSizeLabel.toLowerCase()}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setPeople((p) => Math.max(1, p - 1))}
                disabled={people <= 1}
                aria-label="Decrease participants"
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
                  setPeople((p) => Math.min(activity.maxGroupSize, p + 1))
                }
                disabled={people >= activity.maxGroupSize}
                aria-label="Increase participants"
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
              {formatDateShort(selectedDate)} · {selectedTime} · {people}{' '}
              {people === 1 ? 'person' : 'people'}
            </p>
          </div>
          <button
            type="button"
            disabled={!canContinue}
            onClick={handleContinue}
            className="gs-btn flex-1 bg-brand px-6 text-brand-foreground shadow-sm hover:brightness-[0.98]"
          >
            CONTINUE
          </button>
        </div>
      </div>
    </div>
  );
}
