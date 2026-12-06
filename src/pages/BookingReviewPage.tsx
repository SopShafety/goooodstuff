import { useMemo, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { ArrowLeft, Minus, Pencil, Plus, ShieldCheck } from 'lucide-react';
import {
  formatDateShort,
  formatPrice,
} from '../data/activities';
import { useAppStore } from '../store/AppStoreContext';
import {
  createActivityNavState,
  getActivityOrigin,
} from '../utils/navigation';

export default function BookingReviewPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const origin = getActivityOrigin(location.state);
  const { getActivity } = useAppStore();

  const activity = getActivity(slug);

  const selectedDate = useMemo(() => {
    if (!activity) return '';
    const d = searchParams.get('date');
    if (d && activity.slots[d]?.length) return d;
    return activity.defaultDate;
  }, [activity, searchParams]);

  const selectedTime = useMemo(() => {
    if (!activity) return '';
    const t = searchParams.get('time');
    const slots = activity.slots[selectedDate] ?? [];
    if (t && slots.includes(t)) return t;
    return slots[0] ?? activity.defaultTime;
  }, [activity, searchParams, selectedDate]);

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

  if (!activity) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <h1 className="gs-title text-3xl text-foreground">
          Activity not found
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

  // Ensure total guests is always >= 1
  const safeAdults = adults + youths === 0 ? 1 : adults;
  const totalGuests = safeAdults + youths;
  const maxGuests = activity.maxGroupSize;

  const adultTotal = safeAdults * activity.price;
  const youthTotal = youths * activity.youthPrice;
  const total = adultTotal + youthTotal;

  const editParams = new URLSearchParams({
    date: selectedDate,
    time: selectedTime,
    adults: String(safeAdults),
    youth: String(youths),
  });

  const handleProceed = () => {
    const payParams = new URLSearchParams({
      date: selectedDate,
      time: selectedTime,
      adults: String(safeAdults),
      youth: String(youths),
    });
    navigate(`/listings/${activity.slug}/pay?${payParams.toString()}`, {
      state: createActivityNavState(origin),
    });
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
        {/* Activity summary card */}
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
                <span className="text-xs font-medium text-muted-foreground">
                  / adult
                </span>
              </p>
            </div>
          </div>

          <div className="my-3.5 border-t border-border" />

          <div className="flex items-center justify-between gap-3">
            <p className="text-[14px] font-bold text-foreground">
              {formatDateShort(selectedDate)} · {selectedTime}
            </p>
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

        {/* Participants breakdown */}
        <section aria-label="Participants">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[15px] font-bold text-foreground">
              Participants
            </h2>
            <span className="text-xs font-medium text-muted-foreground">
              {totalGuests} / {maxGuests} max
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
                  {formatPrice(activity.price)} each
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setAdults((a) => (a + youths > 1 && a > 0 ? a - 1 : a))
                  }
                  disabled={safeAdults <= 0 || totalGuests <= 1}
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
                  disabled={totalGuests >= maxGuests}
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
                    ? `${formatPrice(activity.youthPrice)} each`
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
                    !activity.youthAllowed || youths <= 0 || totalGuests <= 1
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
                  disabled={!activity.youthAllowed || totalGuests >= maxGuests}
                  aria-label="Increase youth"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-foreground transition hover:bg-border/70 active:scale-95 disabled:opacity-35"
                >
                  <Plus size={16} />
                </button>
              </div>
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
                    <span>
                      Adult × {safeAdults}
                    </span>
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
        </section>

        {/* Cancellation banner */}
        <div className="flex items-start gap-3 rounded-2xl bg-secondary px-4 py-3.5">
          <ShieldCheck
            size={18}
            className="mt-0.5 shrink-0 text-foreground"
            aria-hidden="true"
          />
          <p className="text-[13px] leading-relaxed text-foreground/85">
            Free cancellation up to 24 hours before the start time. After that
            the booking is non-refundable.
          </p>
        </div>
      </div>

      {/* Sticky bottom CTA */}
      <div className="shrink-0 border-t border-border bg-background/95 px-5 py-3.5 backdrop-blur-md">
        <button
          type="button"
          onClick={handleProceed}
          className="gs-btn w-full bg-brand px-6 text-brand-foreground shadow-sm hover:brightness-[0.98]"
        >
          PROCEED TO PAYMENT
        </button>
      </div>
    </div>
  );
}
