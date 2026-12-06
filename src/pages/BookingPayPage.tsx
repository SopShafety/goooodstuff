import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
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
  Check,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  Lock,
  Phone,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { formatDateShort, formatPrice } from '../data/activities';
import { useAppStore } from '../store/AppStoreContext';
import { useAuth } from '../store/AuthContext';
import { fetchPublishedListingBySlug } from '../services/listingsService';
import {
  createPaidBooking,
  TRANSFER_SLIP_MAX_BYTES,
  uploadTransferSlip,
} from '../services/bookingsService';
import type { Listing, Session } from '../types';
import {
  createActivityNavState,
  getActivityOrigin,
} from '../utils/navigation';

const MAX_SLIP_DIMENSION = 1280;
const SLIP_JPEG_QUALITY = 0.86;

interface PreparedSlip {
  blob: Blob;
  previewUrl: string;
  filename: string;
  sizeBytes: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function compressSlipImage(file: File): Promise<PreparedSlip> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Invalid image file.'));
        return;
      }

      const img = new Image();
      img.onerror = () =>
        reject(
          new Error('Please choose a valid JPG, PNG, or WebP Transfer Slip image.')
        );
      img.onload = () => {
        const { naturalWidth: w, naturalHeight: h } = img;
        if (!w || !h) {
          reject(new Error('Could not read image dimensions.'));
          return;
        }

        const scale = Math.min(1, MAX_SLIP_DIMENSION / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image processing is unavailable in this browser.'));
          return;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.imageSmoothingEnabled = scale < 1;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Failed to optimize Transfer Slip image.'));
              return;
            }
            if (blob.size > TRANSFER_SLIP_MAX_BYTES) {
              reject(new Error('Transfer Slip image must be 5 MB or smaller.'));
              return;
            }
            const previewUrl = canvas.toDataURL('image/jpeg', 0.8);
            const stem =
              file.name.replace(/\.[^.]+$/, '').trim() || 'transfer-slip';
            resolve({
              blob,
              previewUrl,
              filename: `${stem}.jpg`,
              sizeBytes: blob.size,
            });
          },
          'image/jpeg',
          SLIP_JPEG_QUALITY
        );
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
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

function triggerDownload(href: string, filename: string): void {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function BookingPayPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const origin = getActivityOrigin(location.state);
  const {
    createBooking,
    getActivity,
    listingsLoading,
    profile,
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
  const staticPromptPay = activity?.promptPayQr?.qrImageUrl
    ? activity.promptPayQr
    : undefined;
  const hasStaticPromptPay = Boolean(staticPromptPay?.qrImageUrl);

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

  const [guestContact, setGuestContact] = useState(
    () =>
      searchParams.get('guestContact')?.trim() ||
      dbProfile?.contact_phone_or_line?.trim() ||
      profile.contact?.trim() ||
      ''
  );
  const [copiedId, setCopiedId] = useState(false);
  const [preparedSlip, setPreparedSlip] = useState<PreparedSlip | null>(null);
  const [processingSlip, setProcessingSlip] = useState(false);
  const [slipError, setSlipError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const copyIdTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (guestContact.trim()) return;
    const dbContact = dbProfile?.contact_phone_or_line?.trim();
    if (dbContact) {
      setGuestContact(dbContact);
    }
  }, [dbProfile?.contact_phone_or_line, guestContact]);

  useEffect(() => {
    return () => {
      if (copyIdTimerRef.current !== null) {
        window.clearTimeout(copyIdTimerRef.current);
      }
    };
  }, []);

  if ((fetchingListing || listingsLoading) && !activity) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
        <p className="text-sm font-medium text-muted-foreground">
          Loading PromptPay checkout…
        </p>
      </div>
    );
  }

  if (!activity) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <h1 className="gs-title text-3xl text-foreground">Listing not found</h1>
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
  const isFreeListing = activity.price === 0 && totalPrice === 0;
  const isSessionSoldOut = Boolean(
    selectedSession &&
      (selectedSession.status !== 'open' ||
        selectedSession.remainingSeats < totalGuests)
  );
  const requiresSignIn = isSupabaseConfigured && !authLoading && !user;
  const currentUrl = `${location.pathname}${location.search}`;
  const loginRedirectUrl = `/login?redirect=${encodeURIComponent(currentUrl)}`;

  const isNonRefundable = activity.cancellationPolicyCode === 'non_refundable';
  const cancellationTitle = isNonRefundable
    ? 'Non-refundable'
    : 'Free cancellation up to 24 hrs before start';
  const cancellationCopy = isNonRefundable
    ? 'Once verified by the Host, this booking cannot be refunded.'
    : 'Cancel at least 24 hours before start time for a full refund arranged directly by the Host.';

  const reviewParams = new URLSearchParams({
    date: selectedDate,
    time: selectedTime,
    adults: String(safeAdults),
    youth: String(youths),
  });
  if (selectedSession) {
    reviewParams.set('sessionId', selectedSession.id);
  }

  const guestName =
    searchParams.get('guestName')?.trim() ||
    dbProfile?.display_name?.trim() ||
    profile.name?.trim() ||
    'Guest';
  const guestNote = searchParams.get('guestNote')?.trim() || '';

  const canSubmit =
    !isSubmitting &&
    !processingSlip &&
    !isFreeListing &&
    !isSessionSoldOut &&
    hasStaticPromptPay &&
    Boolean(preparedSlip) &&
    (requiresSignIn || guestContact.trim().length > 0);

  const handleSaveQr = async () => {
    if (!staticPromptPay?.qrImageUrl) return;
    try {
      const parsed = dataUrlToBlob(staticPromptPay.qrImageUrl);
      if (parsed) {
        const url = URL.createObjectURL(parsed.blob);
        triggerDownload(url, `promptpay-${activity.slug}.${parsed.ext}`);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const response = await fetch(staticPromptPay.qrImageUrl);
        if (response.ok) {
          const blob = await response.blob();
          const url = URL.createObjectURL(blob);
          const ext = blob.type === 'image/png' ? 'png' : 'jpg';
          triggerDownload(url, `promptpay-${activity.slug}.${ext}`);
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } else {
          triggerDownload(
            staticPromptPay.qrImageUrl,
            `promptpay-${activity.slug}.png`
          );
        }
      }
      showToast('PromptPay QR saved');
    } catch {
      triggerDownload(
        staticPromptPay.qrImageUrl,
        `promptpay-${activity.slug}.png`
      );
      showToast('PromptPay QR saved');
    }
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

  const handleSlipFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so re-selecting the same file still fires onChange
    e.target.value = '';
    if (!file) return;

    setSlipError(null);
    setErrorMsg(null);
    setProcessingSlip(true);

    try {
      const optimized = await compressSlipImage(file);
      setPreparedSlip(optimized);
    } catch (err) {
      setSlipError(
        err instanceof Error
          ? err.message
          : 'Could not read that image. Please try another screenshot.'
      );
    } finally {
      setProcessingSlip(false);
    }
  };

  const handleRemoveSlip = () => {
    setPreparedSlip(null);
    setSlipError(null);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting || processingSlip) return;

    if (requiresSignIn) {
      navigate(loginRedirectUrl, { state: { from: currentUrl } });
      return;
    }

    if (isFreeListing) {
      navigate(`/listings/${activity.slug}/review?${reviewParams.toString()}`, {
        replace: true,
        state: createActivityNavState(origin),
      });
      return;
    }

    if (!hasStaticPromptPay) {
      setErrorMsg(
        'This Host has not uploaded a Static PromptPay QR yet. Please choose another listing.'
      );
      return;
    }

    const trimmedContact = guestContact.trim();
    if (!trimmedContact) {
      setErrorMsg(
        'Please enter your Thai phone number or LINE ID so the Host can reach you.'
      );
      return;
    }

    if (!preparedSlip) {
      setSlipError('Please upload your bank Transfer Slip before submitting.');
      return;
    }

    setErrorMsg(null);
    setSlipError(null);
    setIsSubmitting(true);

    if (isSupabaseConfigured) {
      if (!selectedSession) {
        setIsSubmitting(false);
        setErrorMsg('Please select an upcoming session before paying.');
        return;
      }

      const upload = await uploadTransferSlip(
        preparedSlip.blob,
        preparedSlip.filename
      );
      if (upload.error || !upload.path) {
        setIsSubmitting(false);
        setErrorMsg(
          upload.error ?? 'Failed to upload Transfer Slip. Please try again.'
        );
        return;
      }

      const result = await createPaidBooking({
        sessionId: selectedSession.id,
        adults: safeAdults,
        youths,
        guestName,
        guestContact: trimmedContact,
        transferSlipPath: upload.path,
        guestNote: guestNote || null,
      });

      setIsSubmitting(false);

      if (result.error || !result.booking) {
        setErrorMsg(
          result.error ??
            'Unable to submit your Transfer Slip right now. Please try again.'
        );
        if (slug) {
          const { listing } = await fetchPublishedListingBySlug(slug);
          if (listing) setLiveActivity(listing);
        }
        return;
      }

      updateProfile({
        name: guestName,
        contact: trimmedContact,
      });
      void refreshProfileAndStudio();
      void refreshPublicListings();
      showToast(
        'Transfer Slip submitted! Your seats are held while the Host verifies payment.'
      );
      navigate(`/booking/${result.booking.id}/ticket`, { replace: true });
      return;
    }

    // Local preview fallback when Supabase env vars are absent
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
      guestName,
      guestContact: trimmedContact,
      guestNote: guestNote || undefined,
      notes: guestNote || undefined,
      paymentMethod: 'promptpay',
    });

    setIsSubmitting(false);
    updateProfile({ contact: trimmedContact });
    showToast('Transfer Slip submitted! Your seats are held.');
    navigate(`/booking/${booking.id}/ticket`, { replace: true });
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
              `/listings/${activity.slug}/review?${reviewParams.toString()}`,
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
        <h1 className="gs-title text-[26px] text-foreground">PromptPay</h1>
      </header>

      {/* Scrollable body */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-5 pt-1.5">
        {/* Compact booking summary banner */}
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

        {/* Free listing redirect notice */}
        {isFreeListing && (
          <div className="rounded-2xl border border-border bg-card p-4 text-center">
            <p className="text-[13px] font-bold text-foreground">
              This is a free (฿0) listing
            </p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              No PromptPay transfer is needed — confirm directly on the review
              step.
            </p>
            <Link
              to={`/listings/${activity.slug}/review?${reviewParams.toString()}`}
              state={createActivityNavState(origin)}
              className="gs-btn mt-3 w-full bg-brand px-4 text-brand-foreground"
            >
              GO TO FREE CONFIRMATION
            </Link>
          </div>
        )}

        {/* Single PromptPay-only payment header (ADR 0001) */}
        <section aria-label="Payment method" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#113566]/10 text-[#113566]">
                <QrCode size={14} aria-hidden="true" />
              </span>
              <h2 className="text-[14px] font-bold text-foreground">
                Pay Host directly via PromptPay
              </h2>
            </div>
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
              Card payments coming soon
            </span>
          </div>

          {/* Static PromptPay QR card */}
          <div className="overflow-hidden rounded-[24px] border border-border bg-card shadow-xs">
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

            <div className="px-4 pb-4 pt-3.5">
              {hasStaticPromptPay && staticPromptPay ? (
                <>
                  {/* Host Static PromptPay QR image */}
                  <div className="flex flex-col items-center">
                    <div className="rounded-2xl border border-border/90 bg-white p-2.5 shadow-2xs">
                      <img
                        src={staticPromptPay.qrImageUrl}
                        alt={`Static PromptPay QR for ${staticPromptPay.accountName || activity.hostName}`}
                        className="h-52 w-52 rounded-xl bg-white object-contain"
                      />
                    </div>
                  </div>

                  {/* Manual amount instruction */}
                  <div className="mt-3 rounded-2xl border border-[#113566]/15 bg-[#113566]/5 px-3.5 py-2.5 text-center text-[12px] leading-snug text-[#113566]">
                    Scan in your banking app and enter{' '}
                    <strong className="font-extrabold tabular-nums">
                      {formatPrice(totalPrice)}
                    </strong>{' '}
                    manually.
                  </div>

                  {/* Transfer details */}
                  <div className="mt-3 space-y-1.5 rounded-2xl bg-secondary/75 px-3.5 py-2.5 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-muted-foreground">
                        Exact Amount
                      </span>
                      <span className="text-[15px] font-bold tabular-nums text-foreground">
                        {formatPrice(totalPrice)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-muted-foreground">
                        Recipient
                      </span>
                      <span className="truncate font-semibold text-foreground">
                        {staticPromptPay.accountName || activity.hostName}
                      </span>
                    </div>
                    {staticPromptPay.promptPayId && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-muted-foreground">
                          PromptPay ID
                        </span>
                        <span className="font-mono text-[12px] font-bold text-foreground">
                          {staticPromptPay.promptPayId}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Thai banking app caption */}
                  <p className="mt-2.5 text-center text-[11px] leading-snug text-muted-foreground">
                    Works with K PLUS, SCB EASY, Krungthai NEXT, Bualuang
                    mBanking, or any Thai banking app
                  </p>

                  {/* Utility actions: Save QR & Copy ID */}
                  <div
                    className={`mt-2.5 grid gap-2 ${
                      staticPromptPay.promptPayId ? 'grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void handleSaveQr()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-[12px] font-bold text-foreground transition hover:bg-secondary active:scale-[0.98]"
                    >
                      <Download size={13} aria-hidden="true" />
                      Save QR
                    </button>
                    {staticPromptPay.promptPayId && (
                      <button
                        type="button"
                        onClick={() => void handleCopyPromptPayId()}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-[12px] font-bold text-foreground transition hover:bg-secondary active:scale-[0.98]"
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
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center py-6 text-center">
                  <AlertCircle
                    size={24}
                    className="text-destructive"
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-[13px] font-bold text-foreground">
                    Host PromptPay QR unavailable
                  </p>
                  <p className="mt-1 max-w-[260px] text-[12px] text-muted-foreground">
                    This Host hasn&apos;t added their Static PromptPay QR yet, so
                    paid checkout is currently unavailable.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Cancellation Policy reminder before Transfer Slip upload */}
        <section
          aria-label="Cancellation policy"
          className={`flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-[12px] ${
            isNonRefundable
              ? 'border-amber-500/25 bg-amber-500/8 text-amber-950'
              : 'border-border bg-secondary/60 text-foreground'
          }`}
        >
          {isNonRefundable ? (
            <ShieldAlert
              size={16}
              className="mt-0.5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
          ) : (
            <ShieldCheck
              size={16}
              className="mt-0.5 shrink-0 text-[#117a24]"
              aria-hidden="true"
            />
          )}
          <div className="min-w-0">
            <p className="font-bold">{cancellationTitle}</p>
            <p className="mt-0.5 leading-snug text-muted-foreground">
              {cancellationCopy}
            </p>
          </div>
        </section>

        {/* Inline contact fallback if Guest navigated directly without coming from Review */}
        {!searchParams.get('guestContact')?.trim() && (
          <section aria-label="Contact info">
            <label
              htmlFor="pay-guest-contact"
              className="flex items-center gap-1.5 text-[13px] font-bold text-foreground"
            >
              <Phone size={13} aria-hidden="true" />
              Phone number or LINE ID
            </label>
            <input
              id="pay-guest-contact"
              type="text"
              value={guestContact}
              onChange={(e) => {
                setGuestContact(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="081-234-5678 or @lineid"
              className="mt-1.5 w-full rounded-2xl border border-input bg-white px-4 py-3 text-[14px] font-medium text-foreground placeholder:text-muted-foreground/60 focus:border-ink focus:outline-none"
            />
          </section>
        )}

        {/* Step 2: Upload Transfer Slip card */}
        <section
          aria-label="Upload Transfer Slip"
          className="rounded-[24px] border border-border bg-card p-4 shadow-2xs"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[14px] font-bold text-foreground">
                Upload Transfer Slip
              </h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Required to hold your{' '}
                {totalGuests === 1 ? 'seat' : `${totalGuests} seats`} while the
                Host verifies payment
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
              Required
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            onChange={(e) => void handleSlipFileChange(e)}
            className="sr-only"
            aria-label="Choose Transfer Slip image"
          />

          {processingSlip ? (
            <div className="mt-3 flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-secondary/45 py-8 text-center">
              <Loader2
                size={22}
                className="animate-spin text-muted-foreground"
                aria-hidden="true"
              />
              <p className="text-[12px] font-semibold text-muted-foreground">
                Optimizing slip for fast upload…
              </p>
            </div>
          ) : preparedSlip ? (
            <div className="mt-3 space-y-2.5">
              <div className="relative overflow-hidden rounded-2xl border border-border bg-secondary/30 p-2">
                <img
                  src={preparedSlip.previewUrl}
                  alt="Uploaded Transfer Slip preview"
                  className="mx-auto max-h-64 w-auto rounded-xl object-contain"
                />
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl bg-secondary/70 px-3 py-2 text-[12px]">
                <span className="min-w-0 truncate font-semibold text-foreground">
                  {preparedSlip.filename}
                </span>
                <span className="shrink-0 font-mono text-[11px] font-bold text-muted-foreground">
                  {formatBytes(preparedSlip.sizeBytes)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-[12px] font-bold text-foreground transition hover:bg-secondary active:scale-[0.98] disabled:opacity-50"
                >
                  <RefreshCw size={13} aria-hidden="true" />
                  Replace Slip
                </button>
                <button
                  type="button"
                  onClick={handleRemoveSlip}
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-destructive/25 bg-background px-3 py-2 text-[12px] font-bold text-destructive transition hover:bg-destructive/5 active:scale-[0.98] disabled:opacity-50"
                >
                  <Trash2 size={13} aria-hidden="true" />
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-secondary/35 px-4 py-6 text-center transition hover:border-ink/40 hover:bg-secondary/60 active:scale-[0.99]"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-foreground shadow-2xs">
                <ImagePlus size={20} aria-hidden="true" />
              </span>
              <div>
                <p className="text-[13px] font-bold text-foreground">
                  Tap to upload bank Transfer Slip
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Screenshot from your banking app · JPG, PNG, or WebP (max 5 MB)
                </p>
              </div>
            </button>
          )}

          <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Lock size={12} className="shrink-0" aria-hidden="true" />
            Stored privately — only you and {activity.hostName} can view your
            slip.
          </p>

          {slipError && (
            <p className="mt-2 flex items-center gap-1.5 text-[12px] font-semibold text-destructive">
              <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
              {slipError}
            </p>
          )}
        </section>

        {isSessionSoldOut && (
          <div className="flex items-start gap-2 rounded-2xl border border-destructive/25 bg-destructive/8 px-3.5 py-2.5 text-[12px] font-semibold text-destructive">
            <AlertCircle
              size={15}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <span>
              This session doesn&apos;t have enough seats left for {totalGuests}{' '}
              {totalGuests === 1 ? 'guest' : 'guests'}. Go back to choose
              another session.
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-2xl border border-destructive/25 bg-destructive/8 px-3.5 py-2.5 text-[12px] font-semibold text-destructive">
            <AlertCircle
              size={15}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <span>{errorMsg}</span>
          </div>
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

        {requiresSignIn ? (
          <Link
            to={loginRedirectUrl}
            state={{ from: currentUrl }}
            className="gs-btn w-full bg-brand px-4 text-brand-foreground shadow-sm hover:brightness-[0.98]"
          >
            SIGN IN TO SUBMIT TRANSFER SLIP
          </Link>
        ) : (
          <button
            type="submit"
            disabled={!canSubmit}
            className="gs-btn w-full bg-brand px-4 text-brand-foreground shadow-sm hover:brightness-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isSubmitting ? (
              <>
                <Loader2
                  size={18}
                  className="shrink-0 animate-spin"
                  aria-hidden="true"
                />
                <span className="text-[13px] tracking-[0.06em]">
                  Uploading slip & holding seats…
                </span>
              </>
            ) : (
              <>
                <Upload size={16} className="shrink-0" aria-hidden="true" />
                <span>
                  SUBMIT TRANSFER SLIP · {formatPrice(totalPrice)}
                </span>
              </>
            )}
          </button>
        )}
      </div>
    </form>
  );
}
