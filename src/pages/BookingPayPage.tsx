import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  CreditCard,
  Download,
  Loader2,
  Lock,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import { formatDateShort, formatPrice } from '../data/activities';
import { useAppStore } from '../store/AppStoreContext';
import type { PaymentMethod } from '../types';
import {
  createActivityNavState,
  getActivityOrigin,
} from '../utils/navigation';

const PROMPTPAY_TTL_SECONDS = 15 * 60;

function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)} / ${digits.slice(2)}`;
}

function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function buildPromptPayRef(seedStr: string): string {
  const code = 10000 + (hashSeed(seedStr) % 90000);
  return `PP-${code}`;
}

/**
 * Generates a deterministic 25x25 QR v2-style matrix with 3 corner finder patterns,
 * 1 bottom-right alignment pattern, timing patterns, and a reserved 5x5 center
 * window for the PromptPay emblem.
 */
function buildPromptPayQrMatrix(seedStr: string): boolean[][] {
  const size = 25;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );
  const reserved: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const drawFinder = (startR: number, startC: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = startR + r;
        const cc = startC + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        reserved[rr][cc] = true;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          grid[rr][cc] = false;
        } else if (
          r === 0 ||
          r === 6 ||
          c === 0 ||
          c === 6 ||
          (r >= 2 && r <= 4 && c >= 2 && c <= 4)
        ) {
          grid[rr][cc] = true;
        } else {
          grid[rr][cc] = false;
        }
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // QR v2 alignment pattern centered at (18, 18) -> 5x5 block from 16..20
  for (let r = 16; r <= 20; r++) {
    for (let c = 16; c <= 20; c++) {
      reserved[r][c] = true;
      const dr = Math.abs(r - 18);
      const dc = Math.abs(c - 18);
      grid[r][c] = Math.max(dr, dc) === 2 || (dr === 0 && dc === 0);
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    reserved[i][6] = true;
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  // Reserve clean 5x5 center window (10..14) for subtle PromptPay emblem
  for (let r = 10; r <= 14; r++) {
    for (let c = 10; c <= 14; c++) {
      reserved[r][c] = true;
      grid[r][c] = false;
    }
  }

  let hash = hashSeed(seedStr) || 1337;
  const nextBit = () => {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    return (hash >>> 0) % 100 < 49;
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!reserved[r][c]) {
        grid[r][c] = nextBit();
      }
    }
  }

  return grid;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function dataUrlToBlob(
  dataUrl: string
): { blob: Blob; ext: 'png' | 'jpg' } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  try {
    const mime = match[1].toLowerCase();
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const ext = mime === 'image/png' ? 'png' : 'jpg';
    return { blob: new Blob([bytes], { type: mime }), ext };
  } catch {
    return null;
  }
}

async function copyTextToClipboard(text: string): Promise<void> {
  let copied = false;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      copied = false;
    }
  }
  if (!copied && typeof document !== 'undefined') {
    try {
      const input = document.createElement('textarea');
      input.value = text;
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    } catch {
      // Ignore fallback failure
    }
  }
}

function buildDownloadablePromptPaySvg(
  matrix: boolean[][],
  amountText: string,
  refCode: string
): string {
  const cell = 8;
  const qrOffsetX = 60;
  const qrOffsetY = 92;
  const rects: string[] = [];

  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (matrix[r][c]) {
        rects.push(
          `<rect x="${qrOffsetX + c * cell}" y="${qrOffsetY + r * cell}" width="${cell}" height="${cell}" fill="#121318" />`
        );
      }
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="320" height="420" viewBox="0 0 320 420">
  <rect width="320" height="420" rx="24" fill="#ffffff" />
  <rect width="320" height="64" rx="24" fill="#113566" />
  <rect y="36" width="320" height="28" fill="#113566" />
  <text x="24" y="39" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="700" letter-spacing="1.4">THAI QR PAYMENT</text>
  <rect x="218" y="19" width="78" height="26" rx="6" fill="#ffffff" />
  <text x="257" y="36" text-anchor="middle" fill="#113566" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="800">PromptPay</text>
  <rect x="44" y="76" width="232" height="232" rx="16" fill="#ffffff" stroke="#e5e7eb" stroke-width="1.5" />
  ${rects.join('\n  ')}
  <rect x="142" y="174" width="36" height="36" rx="8" fill="#113566" stroke="#ffffff" stroke-width="3" />
  <text x="160" y="198" text-anchor="middle" fill="#38bdf8" font-family="system-ui, -apple-system, sans-serif" font-size="18" font-weight="800">&#x0E3F;</text>
  <text x="160" y="338" text-anchor="middle" fill="#0f172a" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="800">${escapeXml(amountText)}</text>
  <text x="160" y="364" text-anchor="middle" fill="#475569" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="600">Goooodstuff Thailand</text>
  <text x="160" y="388" text-anchor="middle" fill="#64748b" font-family="ui-monospace, monospace" font-size="12" font-weight="700">Ref: ${escapeXml(refCode)}</text>
</svg>`;
}

export default function BookingPayPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const origin = getActivityOrigin(location.state);
  const { createBooking, getActivity, profile, showToast } = useAppStore();

  const activity = getActivity(slug);
  const staticPromptPay = activity?.promptPayQr?.qrImageUrl
    ? activity.promptPayQr
    : undefined;
  const isStaticPromptPay = Boolean(staticPromptPay?.qrImageUrl);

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

  // Thailand default: PromptPay QR first, Card second
  const [method, setMethod] = useState<PaymentMethod>('promptpay');
  const [qrCycle, setQrCycle] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(PROMPTPAY_TTL_SECONDS);
  const [copiedRef, setCopiedRef] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const [cardNumber, setCardNumber] = useState('1234 5678 9012 3456');
  const [expiry, setExpiry] = useState('08 / 28');
  const [cvc, setCvc] = useState('123');
  const [cardName, setCardName] = useState('PANISARA S.');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const copyIdTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (method !== 'promptpay' || isStaticPromptPay || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [method, isStaticPromptPay, secondsLeft]);

  useEffect(() => {
    return () => {
      if (submitTimerRef.current !== null) {
        window.clearTimeout(submitTimerRef.current);
      }
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (copyIdTimerRef.current !== null) {
        window.clearTimeout(copyIdTimerRef.current);
      }
    };
  }, []);

  const totalGuests = safeAdults + youths;
  const totalPrice = activity
    ? safeAdults * activity.price + youths * activity.youthPrice
    : 0;

  const promptPaySeed = `${activity?.slug ?? 'activity'}:${selectedDate}:${selectedTime}:${safeAdults}:${youths}:${totalPrice}:${qrCycle}`;

  const promptPayRef = useMemo(
    () => buildPromptPayRef(promptPaySeed),
    [promptPaySeed]
  );

  const promptPayMatrix = useMemo(
    () => buildPromptPayQrMatrix(`${promptPaySeed}:${promptPayRef}`),
    [promptPaySeed, promptPayRef]
  );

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

  const cardDigits = cardNumber.replace(/\D/g, '');
  const expiryDigits = expiry.replace(/\D/g, '');
  const cvcDigits = cvc.replace(/\D/g, '');

  const isCardValid =
    cardDigits.length >= 12 &&
    expiryDigits.length === 4 &&
    cvcDigits.length >= 3 &&
    cardName.trim().length >= 2;

  const isQrExpired =
    method === 'promptpay' && !isStaticPromptPay && secondsLeft <= 0;
  const canPay =
    !isSubmitting &&
    !isQrExpired &&
    (method === 'promptpay' || isCardValid);

  const reviewParams = new URLSearchParams({
    date: selectedDate,
    time: selectedTime,
    adults: String(safeAdults),
    youth: String(youths),
  });

  const handleRefreshQr = () => {
    setQrCycle((c) => c + 1);
    setSecondsLeft(PROMPTPAY_TTL_SECONDS);
    showToast('PromptPay QR refreshed');
  };

  const handleSaveQr = () => {
    try {
      if (isStaticPromptPay && staticPromptPay?.qrImageUrl) {
        const parsed = dataUrlToBlob(staticPromptPay.qrImageUrl);
        if (parsed) {
          const url = URL.createObjectURL(parsed.blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `promptpay-${activity.slug}.${parsed.ext}`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } else {
          const link = document.createElement('a');
          link.href = staticPromptPay.qrImageUrl;
          link.download = `promptpay-${activity.slug}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
        showToast('PromptPay QR saved');
        return;
      }

      const svgString = buildDownloadablePromptPaySvg(
        promptPayMatrix,
        formatPrice(totalPrice),
        promptPayRef
      );
      const blob = new Blob([svgString], {
        type: 'image/svg+xml;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `promptpay-${promptPayRef}.svg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // Fallback safely if download is blocked in restricted environments
    }
    showToast('PromptPay QR saved');
  };

  const handleCopyRef = async () => {
    await copyTextToClipboard(promptPayRef);
    setCopiedRef(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedRef(false);
    }, 1800);
    showToast('Reference copied');
  };

  const handleCopyPromptPayId = async () => {
    if (!staticPromptPay?.promptPayId) return;
    await copyTextToClipboard(staticPromptPay.promptPayId);
    setCopiedId(true);
    if (copyIdTimerRef.current !== null) {
      window.clearTimeout(copyIdTimerRef.current);
    }
    copyIdTimerRef.current = window.setTimeout(() => {
      setCopiedId(false);
    }, 1800);
    showToast('PromptPay ID copied');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (method === 'card' && !isCardValid) {
      setErrorMsg('Please complete all card details before paying.');
      return;
    }
    if (isQrExpired) {
      setErrorMsg('This PromptPay QR expired. Refresh QR to continue.');
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);

    const activeMethod = method;
    const delayMs = activeMethod === 'promptpay' ? 600 : 520;

    submitTimerRef.current = window.setTimeout(() => {
      const booking = createBooking({
        activitySlug: activity.slug,
        activityTitle: activity.title,
        activityImage: activity.images[0]?.url ?? '',
        category: activity.category,
        customCategoryLabel:
          activity.category === 'Other'
            ? activity.customCategoryLabel?.trim() || undefined
            : undefined,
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
        paymentMethod: activeMethod,
        cardLast4:
          activeMethod === 'card' ? cardDigits.slice(-4) : undefined,
      });

      showToast(
        activeMethod === 'promptpay'
          ? 'PromptPay payment confirmed! Your e-ticket is ready.'
          : 'Booking confirmed! Your e-ticket is ready.'
      );
      navigate(`/booking/${booking.id}/ticket`, { replace: true });
    }, delayMs);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex min-h-0 flex-1 flex-col bg-background"
      noValidate
    >
      {/* Centered header */}
      <header className="relative flex shrink-0 items-center justify-center px-5 pb-2.5 pt-4">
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
      <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-5 pt-1.5">
        {/* Compact summary banner */}
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-secondary px-4 py-2.5">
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

        {/* Thailand 2-option payment method selector */}
        <section aria-label="Payment method">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-bold text-foreground">
              Payment method
            </h2>
            <span className="text-[11px] font-semibold text-muted-foreground">
              Thailand · THB (฿)
            </span>
          </div>

          <div
            className="mt-2.5 grid grid-cols-2 gap-2.5"
            role="radiogroup"
            aria-label="Select payment method"
          >
            {/* Option 1: PromptPay (Default / Recommended) */}
            <button
              type="button"
              role="radio"
              aria-checked={method === 'promptpay'}
              onClick={() => {
                setMethod('promptpay');
                setErrorMsg(null);
              }}
              className={`group flex flex-col items-start rounded-2xl border p-3 text-left transition active:scale-[0.985] ${
                method === 'promptpay'
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                  : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-1.5">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-xl ${
                    method === 'promptpay'
                      ? 'bg-white/15 text-brand'
                      : 'bg-secondary text-[#113566]'
                  }`}
                >
                  <QrCode size={15} aria-hidden="true" />
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide ${
                    method === 'promptpay'
                      ? 'bg-brand text-brand-foreground'
                      : 'bg-brand/25 text-brand-foreground'
                  }`}
                >
                  Recommended
                </span>
              </div>
              <span className="mt-2 text-[14px] font-bold leading-tight">
                PromptPay
              </span>
              <span
                className={`mt-0.5 text-[11px] font-medium ${
                  method === 'promptpay'
                    ? 'text-ink-foreground/75'
                    : 'text-muted-foreground'
                }`}
              >
                Instant · 0% fee
              </span>
            </button>

            {/* Option 2: Credit / Debit Card */}
            <button
              type="button"
              role="radio"
              aria-checked={method === 'card'}
              onClick={() => {
                setMethod('card');
                setErrorMsg(null);
              }}
              className={`group flex flex-col items-start rounded-2xl border p-3 text-left transition active:scale-[0.985] ${
                method === 'card'
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                  : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-1.5">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-xl ${
                    method === 'card'
                      ? 'bg-white/15 text-brand'
                      : 'bg-secondary text-foreground'
                  }`}
                >
                  <CreditCard size={15} aria-hidden="true" />
                </span>
              </div>
              <span className="mt-2 text-[14px] font-bold leading-tight">
                Card
              </span>
              <span
                className={`mt-0.5 text-[11px] font-medium ${
                  method === 'card'
                    ? 'text-ink-foreground/75'
                    : 'text-muted-foreground'
                }`}
              >
                Visa / Mastercard / JCB
              </span>
            </button>
          </div>
        </section>

        {/* Payment details panel */}
        {method === 'promptpay' ? (
          <section
            aria-label="PromptPay QR payment"
            className="overflow-hidden rounded-[24px] border border-border bg-card shadow-xs"
          >
            {/* Authentic Thai QR Payment navy header band */}
            <div className="flex items-center justify-between bg-[#113566] px-4 py-2.5 text-white">
              <div className="flex items-center gap-2">
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-white/15 text-sky-300"
                  aria-hidden="true"
                >
                  <QrCode size={14} />
                </span>
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-white">
                  THAI QR PAYMENT
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-extrabold tracking-tight text-[#113566]">
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full bg-sky-500"
                  aria-hidden="true"
                />
                PromptPay
              </span>
            </div>

            <div className="px-4 pb-3.5 pt-3">
              {/* Centered PromptPay QR: Host uploaded static QR OR default Goooodstuff SVG */}
              <div className="flex flex-col items-center">
                <div className="relative rounded-2xl border border-border/90 bg-white p-2.5 shadow-2xs">
                  {isStaticPromptPay && staticPromptPay ? (
                    <img
                      src={staticPromptPay.qrImageUrl}
                      alt="Host PromptPay QR"
                      className="h-52 w-52 rounded-xl bg-white object-contain"
                    />
                  ) : (
                    <>
                      <svg
                        width="164"
                        height="164"
                        viewBox="0 0 25 25"
                        shapeRendering="crispEdges"
                        role="img"
                        aria-label={`PromptPay QR code for ${formatPrice(totalPrice)}, reference ${promptPayRef}`}
                        className={
                          isQrExpired ? 'opacity-25 transition' : 'transition'
                        }
                      >
                        <rect width="25" height="25" fill="#ffffff" />
                        {promptPayMatrix.map((row, r) =>
                          row.map((filled, c) =>
                            filled ? (
                              <rect
                                key={`${r}-${c}`}
                                x={c}
                                y={r}
                                width="1"
                                height="1"
                                fill="#121318"
                              />
                            ) : null
                          )
                        )}
                        {/* Subtle center PromptPay emblem */}
                        <rect
                          x="9.8"
                          y="9.8"
                          width="5.4"
                          height="5.4"
                          rx="1.1"
                          fill="#ffffff"
                          shapeRendering="geometricPrecision"
                        />
                        <rect
                          x="10.4"
                          y="10.4"
                          width="4.2"
                          height="4.2"
                          rx="0.85"
                          fill="#113566"
                          shapeRendering="geometricPrecision"
                        />
                        <text
                          x="12.5"
                          y="13.55"
                          textAnchor="middle"
                          fill="#38bdf8"
                          fontSize="3.1"
                          fontWeight="800"
                          fontFamily="system-ui, -apple-system, sans-serif"
                        >
                          ฿
                        </text>
                      </svg>

                      {isQrExpired && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-white/85 px-3 text-center">
                          <p className="text-xs font-bold text-foreground">
                            QR expired
                          </p>
                          <button
                            type="button"
                            onClick={handleRefreshQr}
                            className="mt-2 inline-flex items-center gap-1 rounded-full bg-ink px-3 py-1.5 text-[11px] font-bold text-ink-foreground"
                          >
                            <RefreshCw size={12} aria-hidden="true" />
                            Refresh QR
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Authentic Thailand Static QR instruction banner */}
              {isStaticPromptPay && (
                <div className="mt-3 rounded-2xl border border-[#113566]/15 bg-[#113566]/5 px-3.5 py-2.5 text-center text-[12px] leading-snug text-[#113566]">
                  Static PromptPay QR — scan in your banking app and enter{' '}
                  <strong className="font-extrabold tabular-nums">
                    {formatPrice(totalPrice)}
                  </strong>{' '}
                  manually.
                </div>
              )}

              {/* Payment details */}
              <div className="mt-3 space-y-1.5 rounded-2xl bg-secondary/75 px-3.5 py-2.5 text-[12px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-muted-foreground">
                    Amount
                  </span>
                  <span className="text-[15px] font-bold tabular-nums text-foreground">
                    {formatPrice(totalPrice)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-muted-foreground">
                    {isStaticPromptPay ? 'Recipient' : 'Merchant'}
                  </span>
                  <span className="truncate font-semibold text-foreground">
                    {isStaticPromptPay && staticPromptPay
                      ? staticPromptPay.accountName || activity.hostName
                      : 'Goooodstuff Thailand'}
                  </span>
                </div>
                {isStaticPromptPay && staticPromptPay?.promptPayId && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-muted-foreground">
                      PromptPay ID
                    </span>
                    <span className="font-mono text-[12px] font-bold text-foreground">
                      {staticPromptPay.promptPayId}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-1.5">
                  <span className="font-medium text-muted-foreground">
                    Reference
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[12px] font-bold text-foreground">
                      {promptPayRef}
                    </span>
                    {isStaticPromptPay ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#113566]/10 px-2 py-0.5 text-[11px] font-bold text-[#113566]">
                        Static QR
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                          secondsLeft <= 60
                            ? 'bg-destructive/10 text-destructive'
                            : 'bg-[#113566]/10 text-[#113566]'
                        }`}
                        aria-live="off"
                      >
                        <Clock size={11} aria-hidden="true" />
                        {formatCountdown(secondsLeft)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Thai banking app caption */}
              <p className="mt-2.5 text-center text-[11px] leading-snug text-muted-foreground">
                Scan with K PLUS, SCB EASY, Krungthai NEXT, Bualuang mBanking,
                or any Thai banking app
              </p>

              {/* Compact utility row */}
              <div
                className={`mt-2.5 grid gap-2 ${
                  isStaticPromptPay && staticPromptPay?.promptPayId
                    ? 'grid-cols-3'
                    : 'grid-cols-2'
                }`}
              >
                <button
                  type="button"
                  onClick={handleSaveQr}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-2 text-[12px] font-bold text-foreground transition hover:bg-secondary active:scale-[0.98]"
                >
                  <Download size={13} aria-hidden="true" />
                  Save QR
                </button>
                {isStaticPromptPay && staticPromptPay?.promptPayId && (
                  <button
                    type="button"
                    onClick={handleCopyPromptPayId}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-2 text-[12px] font-bold text-foreground transition hover:bg-secondary active:scale-[0.98]"
                  >
                    {copiedId ? (
                      <Check
                        size={13}
                        className="text-[#16a34a]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy size={13} aria-hidden="true" />
                    )}
                    Copy ID
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopyRef}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-2 text-[12px] font-bold text-foreground transition hover:bg-secondary active:scale-[0.98]"
                >
                  {copiedRef ? (
                    <Check
                      size={13}
                      className="text-[#16a34a]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Copy size={13} aria-hidden="true" />
                  )}
                  Copy Ref
                </button>
              </div>
            </div>
          </section>
        ) : (
          <div className="space-y-3.5">
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="card-number"
                  className="block text-[13px] font-medium text-muted-foreground"
                >
                  Card Number
                </label>
                <span className="text-[11px] font-semibold text-muted-foreground">
                  Visa · Mastercard · JCB
                </span>
              </div>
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
                  className="w-full rounded-2xl border border-input bg-white px-4 py-3.5 pr-11 text-[15px] font-medium text-foreground placeholder:text-muted-foreground/60 focus:border-ink focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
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
                  className="mt-1.5 w-full rounded-2xl border border-input bg-white px-4 py-3.5 text-[15px] font-medium text-foreground placeholder:text-muted-foreground/60 focus:border-ink focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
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
                  className="mt-1.5 w-full rounded-2xl border border-input bg-white px-4 py-3.5 text-[15px] font-medium text-foreground placeholder:text-muted-foreground/60 focus:border-ink focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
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
                className="mt-1.5 w-full rounded-2xl border border-input bg-white px-4 py-3.5 text-[15px] font-medium text-foreground placeholder:text-muted-foreground/60 focus:border-ink focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
              />
            </div>

            <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
              <Lock size={13} aria-hidden="true" />
              Demo checkout — no real charge is made.
            </p>
          </div>
        )}

        {errorMsg && (
          <p className="text-[13px] font-medium text-destructive">{errorMsg}</p>
        )}
      </div>

      {/* Sticky bottom bar */}
      <div className="shrink-0 border-t border-border bg-background/95 px-5 pb-4 pt-3 backdrop-blur-md">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-[15px] font-bold text-foreground">Total</span>
          <span className="text-[18px] font-bold tabular-nums text-foreground">
            {formatPrice(totalPrice)}
          </span>
        </div>

        <button
          type="submit"
          disabled={!canPay}
          className="gs-btn w-full bg-brand px-4 text-brand-foreground shadow-sm hover:brightness-[0.98]"
        >
          {isSubmitting ? (
            <>
              <Loader2
                size={18}
                className="shrink-0 animate-spin"
                aria-hidden="true"
              />
              <span className="text-[13px] tracking-[0.06em]">
                {method === 'promptpay'
                  ? 'Verifying PromptPay transfer...'
                  : 'Processing...'}
              </span>
            </>
          ) : method === 'promptpay' ? (
            `I'VE PAID · CONFIRM ${formatPrice(totalPrice)}`
          ) : (
            `PAY ${formatPrice(totalPrice)}`
          )}
        </button>
      </div>
    </form>
  );
}
