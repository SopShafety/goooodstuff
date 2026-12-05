import { useMemo, useState, type FormEvent } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  Smartphone,
  Wallet,
} from 'lucide-react';
import {
  formatDateShort,
  formatPrice,
  getActivityBySlug,
} from '../data/activities';
import { useAppStore } from '../store/AppStoreContext';
import type { PaymentMethod } from '../types';
import {
  createActivityNavState,
  getActivityOrigin,
} from '../utils/navigation';

type UIPaymentMethod = 'card' | 'apple-pay' | 'paypal';

function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)} / ${digits.slice(2)}`;
}

export default function BookingPayPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const origin = getActivityOrigin(location.state);
  const { createBooking, profile, showToast } = useAppStore();

  const activity = getActivityBySlug(slug);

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

  const adults = useMemo(() => {
    const parsed = Number.parseInt(searchParams.get('adults') ?? '1', 10);
    if (Number.isNaN(parsed)) return 1;
    return Math.max(0, parsed);
  }, [searchParams]);

  const youths = useMemo(() => {
    if (activity && !activity.youthAllowed) return 0;
    const raw = searchParams.get('youth') ?? searchParams.get('youths') ?? '0';
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) return 0;
    return Math.max(0, parsed);
  }, [activity, searchParams]);

  const safeAdults = adults + youths === 0 ? 1 : adults;

  const [method, setMethod] = useState<UIPaymentMethod>('card');
  const [cardNumber, setCardNumber] = useState('1234 5678 9012 3456');
  const [expiry, setExpiry] = useState('08 / 28');
  const [cvc, setCvc] = useState('123');
  const [cardName, setCardName] = useState('PANISARA S.');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  const totalGuests = safeAdults + youths;
  const totalPrice =
    safeAdults * activity.price + youths * activity.youthPrice;

  const cardDigits = cardNumber.replace(/\D/g, '');
  const expiryDigits = expiry.replace(/\D/g, '');
  const cvcDigits = cvc.replace(/\D/g, '');

  const isCardValid =
    cardDigits.length >= 12 &&
    expiryDigits.length === 4 &&
    cvcDigits.length >= 3 &&
    cardName.trim().length >= 2;

  const canPay = !isSubmitting && (method !== 'card' || isCardValid);

  const reviewParams = new URLSearchParams({
    date: selectedDate,
    time: selectedTime,
    adults: String(safeAdults),
    youth: String(youths),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (method === 'card' && !isCardValid) {
      setErrorMsg('Please complete all card details before paying.');
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);

    const persistedMethod: PaymentMethod =
      method === 'paypal' ? 'promptpay' : method;

    window.setTimeout(() => {
      const booking = createBooking({
        activitySlug: activity.slug,
        activityTitle: activity.title,
        activityImage: activity.images[0]?.url ?? '',
        category: activity.category,
        neighborhood: activity.neighborhood,
        meetingPoint: activity.meetingPoint,
        hostName: activity.hostName,
        date: selectedDate,
        time: selectedTime,
        durationLabel: activity.durationLabel,
        adults: safeAdults,
        youths,
        unitAdultPrice: activity.price,
        unitYouthPrice: activity.youthPrice,
        totalPrice,
        guestName: profile.name,
        guestEmail: profile.email,
        guestPhone: profile.phone,
        paymentMethod: persistedMethod,
      });

      showToast('Booking confirmed! Your e-ticket is ready.');
      navigate(`/booking/${booking.id}/ticket`, { replace: true });
    }, 520);
  };

  const methods: Array<{ id: UIPaymentMethod; label: string }> = [
    { id: 'card', label: 'Card' },
    { id: 'apple-pay', label: 'Apple Pay' },
    { id: 'paypal', label: 'PayPal' },
  ];

  return (
    <form
      onSubmit={handleSubmit}
      className="flex min-h-0 flex-1 flex-col bg-background"
      noValidate
    >
      {/* Centered header */}
      <header className="relative flex shrink-0 items-center justify-center px-5 pb-3 pt-5">
        <button
          type="button"
          onClick={() =>
            navigate(
              `/activity/${activity.slug}/review?${reviewParams.toString()}`,
              {
                replace: true,
                state: createActivityNavState(origin),
              }
            )
          }
          aria-label="Back to review"
          className="absolute left-5 flex h-10 w-10 items-center justify-center rounded-full text-foreground transition hover:bg-secondary active:scale-95"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="gs-title text-[26px] text-foreground">Payment</h1>
      </header>

      {/* Scrollable body */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-8 pt-2">
        {/* Compact summary banner */}
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-secondary px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-[14px] font-bold text-foreground">
              {activity.title}
            </p>
            <p className="mt-0.5 text-[12px] font-medium text-muted-foreground">
              {formatDateShort(selectedDate)} · {selectedTime} · {totalGuests}{' '}
              {totalGuests === 1 ? 'person' : 'people'}
            </p>
          </div>
          <span className="shrink-0 text-[15px] font-bold tabular-nums text-foreground">
            {formatPrice(totalPrice)}
          </span>
        </div>

        {/* Payment method radio pills */}
        <section aria-label="Payment method">
          <h2 className="text-[15px] font-bold text-foreground">
            Payment method
          </h2>
          <div
            className="mt-3 grid grid-cols-3 gap-2"
            role="radiogroup"
            aria-label="Select payment method"
          >
            {methods.map(({ id, label }) => {
              const active = method === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setMethod(id);
                    setErrorMsg(null);
                  }}
                  className={`rounded-full border px-3 py-3 text-[13px] font-bold transition active:scale-[0.98] ${
                    active
                      ? 'border-ink bg-ink text-ink-foreground shadow-xs'
                      : 'border-border bg-card text-foreground hover:bg-secondary/60'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Payment details panel */}
        {method === 'card' ? (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="card-number"
                className="block text-[13px] font-medium text-muted-foreground"
              >
                Card Number
              </label>
              <div className="relative mt-1.5">
                <input
                  id="card-number"
                  type="text"
                  inputMode="numeric"
                  autoComplete="cc-number"
                  value={cardNumber}
                  onChange={(e) => {
                    setCardNumber(formatCardNumber(e.target.value));
                    setErrorMsg(null);
                  }}
                  placeholder="1234 5678 9012 3456"
                  className="w-full rounded-2xl border border-input bg-card px-4 py-3.5 pr-11 text-[15px] font-medium text-foreground placeholder:text-muted-foreground/60 focus:border-ink focus:outline-none"
                />
                <CreditCard
                  size={18}
                  className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="card-expiry"
                  className="block text-[13px] font-medium text-muted-foreground"
                >
                  Expiry Date
                </label>
                <input
                  id="card-expiry"
                  type="text"
                  inputMode="numeric"
                  autoComplete="cc-exp"
                  value={expiry}
                  onChange={(e) => {
                    setExpiry(formatExpiry(e.target.value));
                    setErrorMsg(null);
                  }}
                  placeholder="MM / YY"
                  className="mt-1.5 w-full rounded-2xl border border-input bg-card px-4 py-3.5 text-[15px] font-medium text-foreground placeholder:text-muted-foreground/60 focus:border-ink focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="card-cvc"
                  className="block text-[13px] font-medium text-muted-foreground"
                >
                  CVC
                </label>
                <input
                  id="card-cvc"
                  type="text"
                  inputMode="numeric"
                  autoComplete="cc-csc"
                  maxLength={4}
                  value={cvc}
                  onChange={(e) => {
                    setCvc(e.target.value.replace(/\D/g, '').slice(0, 4));
                    setErrorMsg(null);
                  }}
                  placeholder="123"
                  className="mt-1.5 w-full rounded-2xl border border-input bg-card px-4 py-3.5 text-[15px] font-medium text-foreground placeholder:text-muted-foreground/60 focus:border-ink focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="card-name"
                className="block text-[13px] font-medium text-muted-foreground"
              >
                Name on Card
              </label>
              <input
                id="card-name"
                type="text"
                autoComplete="cc-name"
                value={cardName}
                onChange={(e) => {
                  setCardName(e.target.value.toUpperCase());
                  setErrorMsg(null);
                }}
                placeholder="PANISARA S."
                className="mt-1.5 w-full rounded-2xl border border-input bg-card px-4 py-3.5 text-[15px] font-medium text-foreground placeholder:text-muted-foreground/60 focus:border-ink focus:outline-none"
              />
            </div>

            {errorMsg && (
              <p className="text-[13px] font-medium text-destructive">
                {errorMsg}
              </p>
            )}

            <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
              <Lock size={13} aria-hidden="true" />
              Demo checkout — no real charge is made.
            </p>
          </div>
        ) : method === 'apple-pay' ? (
          <div className="rounded-3xl border border-border bg-card p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-ink-foreground">
                <Smartphone size={20} />
              </div>
              <div>
                <p className="text-[15px] font-bold text-foreground">
                  Apple Pay Express
                </p>
                <p className="text-xs text-muted-foreground">
                  Linked to Visa •••• 3456
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-2xl bg-secondary px-3.5 py-2.5 text-[13px] text-foreground/85">
              <CheckCircle2
                size={16}
                className="shrink-0 text-[#22c55e]"
                aria-hidden="true"
              />
              <span>Instant confirmation with Face ID / Touch ID</span>
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-border bg-card p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-ink-foreground">
                <Wallet size={20} />
              </div>
              <div>
                <p className="text-[15px] font-bold text-foreground">
                  PayPal One-Tap
                </p>
                <p className="text-xs text-muted-foreground">{profile.email}</p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-2xl bg-secondary px-3.5 py-2.5 text-[13px] text-foreground/85">
              <CheckCircle2
                size={16}
                className="shrink-0 text-[#22c55e]"
                aria-hidden="true"
              />
              <span>Verified express checkout ready for {profile.name}</span>
            </div>
          </div>
        )}
      </div>

      {/* Sticky bottom bar */}
      <div className="shrink-0 border-t border-border bg-background/95 px-5 pb-4 pt-3.5 backdrop-blur-md">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[15px] font-bold text-foreground">Total</span>
          <span className="text-[18px] font-bold tabular-nums text-foreground">
            {formatPrice(totalPrice)}
          </span>
        </div>

        <button
          type="submit"
          disabled={!canPay}
          className="gs-btn w-full bg-brand px-6 text-brand-foreground shadow-sm hover:brightness-[0.98]"
        >
          {isSubmitting ? (
            <>
              <Loader2 size={18} className="animate-spin" aria-hidden="true" />
              PROCESSING...
            </>
          ) : (
            `PAY ${formatPrice(totalPrice)}`
          )}
        </button>
      </div>
    </form>
  );
}
