import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import { useAuth } from '../../store/AuthContext';
import { isSupabaseConfigured, type StudioRow } from '../../lib/supabase';
import { fetchMyStudio } from '../../services/studioService';
import {
  createListingWithSessions,
  fetchMyListingBySlug,
  updateListingWithSessions,
} from '../../services/hostListingsService';
import {
  ALL_CATEGORIES,
  DISCOVER_DATES,
  PRESET_COVER_PHOTOS,
  formatCancellationPolicyLabel,
  formatPrice,
} from '../../data/activities';
import { CategoryIcon } from '../../components/CategoryIcon';
import { CoverPhotoPicker } from '../../components/host/CoverPhotoPicker';
import {
  LocationFields,
  findPresetNeighborhood,
  getNeighborhoodMapPos,
  isPresetNeighborhood,
} from '../../components/host/LocationFields';
import { PromptPayQrUploader } from '../../components/host/PromptPayQrUploader';
import { SlotBuilder } from '../../components/host/SlotBuilder';
import type {
  Activity,
  ActivityAboutStep,
  ActivityCategory,
  ActivityImage,
  CancellationPolicy,
  CreateHostWorkshopInput,
  PromptPayQrConfig,
  WorkshopStatus,
} from '../../types';

const SKILL_LEVELS = ['Beginner friendly', 'All levels', 'Intermediate'] as const;

const DURATION_OPTIONS = [
  { hours: 1, label: '1 hr' },
  { hours: 1.5, label: '1.5 hrs' },
  { hours: 2, label: '2 hrs' },
  { hours: 3, label: '3 hrs' },
  { hours: 4, label: '4 hrs' },
];

const CANCELLATION_OPTIONS: Array<{
  value: CancellationPolicy;
  label: string;
  helper: string;
}> = [
  {
    value: 'free_24h',
    label: '24h Free Cancellation',
    helper: 'Guests can self-cancel up to 24 hours before session start.',
  },
  {
    value: 'non_refundable',
    label: 'Non-refundable',
    helper: 'Bookings are final once confirmed — no self-cancellation refunds.',
  },
];

function buildDefaultSlots(): Record<string, string[]> {
  const firstDate = DISCOVER_DATES[1]?.iso ?? DISCOVER_DATES[0]?.iso ?? '2026-12-07';
  const secondDate = DISCOVER_DATES[3]?.iso ?? DISCOVER_DATES[2]?.iso ?? firstDate;
  if (secondDate === firstDate) {
    return { [firstDate]: ['10:00', '14:00'] };
  }
  return {
    [firstDate]: ['14:00'],
    [secondDate]: ['10:00'],
  };
}

function extractEditableSlots(workshop: Activity): Record<string, string[]> {
  if (Array.isArray(workshop.sessions) && workshop.sessions.length > 0) {
    const derived: Record<string, string[]> = {};
    for (const session of workshop.sessions) {
      if (session.status === 'cancelled') continue;
      if (!derived[session.dateIso]) {
        derived[session.dateIso] = [];
      }
      if (!derived[session.dateIso].includes(session.startTime)) {
        derived[session.dateIso].push(session.startTime);
      }
    }
    for (const key of Object.keys(derived)) {
      derived[key].sort();
    }
    if (Object.keys(derived).length > 0) {
      return derived;
    }
  }
  return { ...workshop.slots };
}

function resolveInitialCancellationPolicy(
  workshop?: Activity
): CancellationPolicy {
  if (!workshop) return 'free_24h';
  if (workshop.cancellationPolicyCode === 'non_refundable') {
    return 'non_refundable';
  }
  if (/non-refundable/i.test(workshop.cancellationPolicy)) {
    return 'non_refundable';
  }
  return 'free_24h';
}

const DEFAULT_STEPS: ActivityAboutStep[] = [
  {
    title: 'Welcome & intro',
    description:
      'Settle in with iced tea, meet the group, and get an overview of tools and materials.',
  },
  {
    title: 'Hands-on session',
    description:
      'Guided step-by-step practice at your own pace with 1-on-1 tips from your host.',
  },
  {
    title: 'Wrap-up & share',
    description:
      'Finish your creation, snap photos, and take home everything you made.',
  },
];

const DEFAULT_INCLUDED = [
  'All materials, tools & studio apron',
  'Chilled Thai herbal tea & light snacks',
  'Step-by-step guidance from your host',
];

const DEFAULT_GOOD_TO_KNOW = [
  'Complete beginners welcome — no prior experience needed',
  'Please arrive 10 minutes before your session starts',
];

interface FormErrors {
  images?: string;
  title?: string;
  customCategory?: string;
  neighborhood?: string;
  meetingPoint?: string;
  price?: string;
  slots?: string;
  promptPayQr?: string;
}

export default function HostWorkshopFormPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const {
    profile,
    getActivity,
    createHostWorkshop,
    updateHostWorkshop,
    refreshPublicListings,
    showToast,
  } = useAppStore();
  const { user, dbStudio, authLoading } = useAuth();

  const isEditMode = Boolean(slug);

  const [dbStudioState, setDbStudioState] = useState<StudioRow | null>(dbStudio);
  const [dbListing, setDbListing] = useState<Activity | null>(null);
  const [loadingInitial, setLoadingInitial] = useState<boolean>(
    isSupabaseConfigured
  );
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load live Studio (and existing Listing in edit mode) from Postgres when Supabase is configured
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoadingInitial(false);
      return;
    }
    if (authLoading) return;
    if (!user) {
      setLoadingInitial(false);
      return;
    }

    let cancelled = false;
    setLoadingInitial(true);

    const run = async () => {
      if (isEditMode && slug) {
        const res = await fetchMyListingBySlug(slug);
        if (cancelled) return;
        setDbStudioState(res.studio ?? dbStudio);
        setDbListing(res.listing);
      } else {
        const res = await fetchMyStudio();
        if (cancelled) return;
        setDbStudioState(res.studio ?? dbStudio);
      }
      if (!cancelled) {
        setLoadingInitial(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [isEditMode, slug, user, authLoading, dbStudio]);

  const localWorkshop = useMemo(
    () => (isEditMode && !isSupabaseConfigured ? getActivity(slug) : undefined),
    [isEditMode, getActivity, slug]
  );

  const existingWorkshop = isSupabaseConfigured
    ? (dbListing ?? undefined)
    : localWorkshop;

  const activeStudio = dbStudioState ?? dbStudio;
  const studioVerificationStatus =
    activeStudio?.verification_status ?? profile.studioVerificationStatus;
  const isStudioApproved =
    !isSupabaseConfigured || studioVerificationStatus === 'approved';

  const defaultStudioName =
    activeStudio?.name?.trim() ||
    profile.studioName?.trim() ||
    (profile.name?.trim() ? `${profile.name.trim()}'s Studio` : 'Panisara Studio');

  const defaultHostBio = activeStudio?.bio?.trim() || profile.hostBio?.trim() || '';

  const presetInterests = (profile.interests ?? []).filter((cat) =>
    ALL_CATEGORIES.includes(cat)
  );
  const firstCustomProfileCategory =
    profile.customCategories?.[0]?.trim() || '';
  const shouldPrefillOtherCategory =
    presetInterests.length === 0 && Boolean(firstCustomProfileCategory);

  const defaultCategory: ActivityCategory = shouldPrefillOtherCategory
    ? 'Other'
    : (presetInterests[0] ?? 'Craft');
  const defaultCustomCategoryLabel = shouldPrefillOtherCategory
    ? firstCustomProfileCategory
    : '';

  const defaultNeighborhood =
    activeStudio?.primary_neighborhood?.trim() ||
    profile.savedAreas?.[0]?.trim() ||
    'Ari';

  const initialNeighborhoodRaw =
    existingWorkshop?.neighborhood ?? defaultNeighborhood;
  const initialMatchedPreset = findPresetNeighborhood(initialNeighborhoodRaw);
  const initialIsOther = !initialMatchedPreset;
  const initialNeighborhood = initialMatchedPreset
    ? initialMatchedPreset.name
    : initialNeighborhoodRaw;

  const defaultCoverImage = useMemo<ActivityImage>(() => {
    const first = PRESET_COVER_PHOTOS[0];
    return first
      ? { url: first.url, alt: first.alt, caption: first.caption }
      : { url: '', alt: 'Workshop cover' };
  }, []);

  // Form state
  const [images, setImages] = useState<ActivityImage[]>(() =>
    existingWorkshop
      ? existingWorkshop.images.slice(0, 3)
      : defaultCoverImage.url
        ? [defaultCoverImage]
        : []
  );
  const [title, setTitle] = useState(existingWorkshop?.title ?? '');
  const [category, setCategory] = useState<ActivityCategory>(
    existingWorkshop?.category ?? defaultCategory
  );
  const [customCategoryLabel, setCustomCategoryLabel] = useState<string>(
    existingWorkshop
      ? existingWorkshop.category === 'Other'
        ? (existingWorkshop.customCategoryLabel ?? '')
        : ''
      : defaultCustomCategoryLabel
  );
  const [hostName, setHostName] = useState(
    existingWorkshop?.hostName ?? defaultStudioName
  );
  const [hostBio, setHostBio] = useState(
    existingWorkshop?.hostBio ?? defaultHostBio
  );
  const [tagline, setTagline] = useState(existingWorkshop?.tagline ?? '');
  const [level, setLevel] = useState(
    existingWorkshop?.level ?? 'Beginner friendly'
  );
  const [neighborhood, setNeighborhood] = useState(initialNeighborhood);
  const [isOtherNeighborhood, setIsOtherNeighborhood] = useState(initialIsOther);
  const [customNeighborhood, setCustomNeighborhood] = useState(
    initialIsOther ? initialNeighborhood : ''
  );
  const [meetingPoint, setMeetingPoint] = useState(
    existingWorkshop?.meetingPoint ?? ''
  );
  const [meetingNote, setMeetingNote] = useState(
    existingWorkshop?.meetingNote ?? ''
  );
  const [priceStr, setPriceStr] = useState(
    String(existingWorkshop?.price ?? 850)
  );
  const [youthAllowed, setYouthAllowed] = useState(
    existingWorkshop?.youthAllowed ?? true
  );
  const [durationHours, setDurationHours] = useState(
    existingWorkshop?.durationHours ?? 2
  );
  const [maxGroupSize, setMaxGroupSize] = useState(
    existingWorkshop?.maxGroupSize ?? 8
  );
  const [cancellationPolicy, setCancellationPolicy] =
    useState<CancellationPolicy>(() =>
      resolveInitialCancellationPolicy(existingWorkshop)
    );
  const [slots, setSlots] = useState<Record<string, string[]>>(() =>
    existingWorkshop ? extractEditableSlots(existingWorkshop) : buildDefaultSlots()
  );
  const [promptPayQr, setPromptPayQr] = useState<PromptPayQrConfig | null>(() =>
    existingWorkshop?.promptPayQr ? { ...existingWorkshop.promptPayQr } : null
  );

  // What Guests Should Know
  const [showKnowDetails, setShowKnowDetails] = useState(isEditMode);
  const [steps, setSteps] = useState<ActivityAboutStep[]>(() =>
    existingWorkshop?.about.steps?.length
      ? existingWorkshop.about.steps.map((s) => ({ ...s }))
      : DEFAULT_STEPS.map((s) => ({ ...s }))
  );
  const [included, setIncluded] = useState<string[]>(() =>
    existingWorkshop?.about.included?.length
      ? [...existingWorkshop.about.included]
      : [...DEFAULT_INCLUDED]
  );
  const [takeHome, setTakeHome] = useState(
    existingWorkshop?.about.takeHome ??
      'Your finished piece & printed studio guide'
  );
  const [goodToKnow, setGoodToKnow] = useState<string[]>(() =>
    existingWorkshop?.about.goodToKnow?.length
      ? [...existingWorkshop.about.goodToKnow]
      : [...DEFAULT_GOOD_TO_KNOW]
  );

  const [errors, setErrors] = useState<FormErrors>({});

  // Section refs for smooth scroll to first validation error
  const photosRef = useRef<HTMLElement>(null);
  const basicsRef = useRef<HTMLElement>(null);
  const locationRef = useRef<HTMLElement>(null);
  const pricingRef = useRef<HTMLElement>(null);
  const scheduleRef = useRef<HTMLElement>(null);
  const promptPayRef = useRef<HTMLElement>(null);
  const customCategoryInputRef = useRef<HTMLInputElement>(null);
  const shouldFocusCustomCategoryRef = useRef(false);

  // Booked counts map for SlotBuilder session protection
  const bookedCountsBySlot = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of existingWorkshop?.sessions ?? []) {
      if (s.status === 'cancelled') continue;
      if (s.bookedSeats > 0) {
        map[`${s.dateIso}|${s.startTime}`] = s.bookedSeats;
      }
    }
    return map;
  }, [existingWorkshop?.sessions]);

  const maxBookedSeats = useMemo(() => {
    let max = 0;
    for (const s of existingWorkshop?.sessions ?? []) {
      if (s.status === 'cancelled') continue;
      if (s.bookedSeats > max) max = s.bookedSeats;
    }
    return max;
  }, [existingWorkshop?.sessions]);

  useEffect(() => {
    if (category === 'Other' && shouldFocusCustomCategoryRef.current) {
      shouldFocusCustomCategoryRef.current = false;
      customCategoryInputRef.current?.focus();
    }
  }, [category]);

  // Hydrate studio defaults in create mode once studio loads
  useEffect(() => {
    if (!isEditMode && activeStudio) {
      setHostName((prev) =>
        prev === 'Panisara Studio' || !prev.trim() ? activeStudio.name : prev
      );
      setHostBio((prev) => (prev ? prev : activeStudio.bio || ''));
    }
  }, [isEditMode, activeStudio]);

  // Sync state if navigating between /host/new and /host/:slug/edit or when Postgres listing loads
  useEffect(() => {
    if (isEditMode && existingWorkshop) {
      setImages(existingWorkshop.images.slice(0, 3));
      setTitle(existingWorkshop.title);
      setCategory(existingWorkshop.category);
      setCustomCategoryLabel(
        existingWorkshop.category === 'Other'
          ? (existingWorkshop.customCategoryLabel ?? '')
          : ''
      );
      setHostName(existingWorkshop.hostName);
      setHostBio(existingWorkshop.hostBio ?? '');
      setTagline(existingWorkshop.tagline);
      setLevel(existingWorkshop.level ?? 'Beginner friendly');
      const matchedPreset = findPresetNeighborhood(
        existingWorkshop.neighborhood
      );
      const nextIsOther = !matchedPreset;
      setNeighborhood(
        matchedPreset ? matchedPreset.name : existingWorkshop.neighborhood
      );
      setIsOtherNeighborhood(nextIsOther);
      setCustomNeighborhood(nextIsOther ? existingWorkshop.neighborhood : '');
      setMeetingPoint(existingWorkshop.meetingPoint);
      setMeetingNote(existingWorkshop.meetingNote ?? '');
      setPriceStr(String(existingWorkshop.price));
      setYouthAllowed(existingWorkshop.youthAllowed);
      setDurationHours(existingWorkshop.durationHours);
      setMaxGroupSize(existingWorkshop.maxGroupSize);
      setCancellationPolicy(resolveInitialCancellationPolicy(existingWorkshop));
      setSlots(extractEditableSlots(existingWorkshop));
      setPromptPayQr(
        existingWorkshop.promptPayQr ? { ...existingWorkshop.promptPayQr } : null
      );
      setSteps(
        existingWorkshop.about.steps?.length
          ? existingWorkshop.about.steps.map((s) => ({ ...s }))
          : DEFAULT_STEPS.map((s) => ({ ...s }))
      );
      setIncluded(
        existingWorkshop.about.included?.length
          ? [...existingWorkshop.about.included]
          : [...DEFAULT_INCLUDED]
      );
      setTakeHome(existingWorkshop.about.takeHome ?? '');
      setGoodToKnow(
        existingWorkshop.about.goodToKnow?.length
          ? [...existingWorkshop.about.goodToKnow]
          : [...DEFAULT_GOOD_TO_KNOW]
      );
      setErrors({});
      setSubmitError(null);
    }
  }, [isEditMode, existingWorkshop]);

  if (loadingInitial) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <Loader2 size={28} className="animate-spin text-muted-foreground" />
        <p className="mt-3 text-[13px] font-semibold text-muted-foreground">
          Loading workshop...
        </p>
      </div>
    );
  }

  // Graceful Not Found state when edit slug is missing or not a host workshop
  if (isEditMode && (!existingWorkshop || !existingWorkshop.isHostCreated)) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-secondary text-foreground">
          <Sparkles size={24} />
        </div>
        <h1 className="gs-title mt-5 text-[30px] text-foreground">
          Workshop not found
        </h1>
        <p className="mt-2 max-w-[270px] text-[14px] leading-relaxed text-muted-foreground">
          We couldn&apos;t find this workshop in your Host Studio. It may have
          been deleted.
        </p>
        <Link
          to="/host"
          className="gs-btn mt-7 w-full max-w-[260px] bg-brand px-6 text-brand-foreground"
        >
          BACK TO HOST STUDIO
        </Link>
      </div>
    );
  }

  const parsedPrice = priceStr.trim() === '' ? Number.NaN : Number(priceStr);
  const isPriceValid =
    !Number.isNaN(parsedPrice) && Number.isFinite(parsedPrice) && parsedPrice >= 0;
  const isFreeListing = isPriceValid && Math.round(parsedPrice) === 0;
  const isPaidListing = isPriceValid && Math.round(parsedPrice) > 0;
  const youthPreviewPrice = isPaidListing ? Math.round(parsedPrice / 2) : 0;

  const hasValidSlot = Object.values(slots).some(
    (times) => Array.isArray(times) && times.length > 0
  );

  const validate = (targetStatus: WorkshopStatus): FormErrors => {
    const next: FormErrors = {};
    if (images.length === 0) {
      next.images = 'Add at least 1 cover photo.';
    }
    if (!title.trim()) {
      next.title = 'Enter a workshop title.';
    }
    if (category === 'Other' && !customCategoryLabel.trim()) {
      next.customCategory = 'Enter a custom workshop category.';
    }
    const activeNeighborhood = isOtherNeighborhood
      ? customNeighborhood.trim()
      : neighborhood.trim();
    if (!activeNeighborhood) {
      next.neighborhood = 'Enter a Bangkok neighborhood.';
    }
    if (!meetingPoint.trim()) {
      next.meetingPoint = 'Enter a meeting point so guests know where to go.';
    }
    if (!isPriceValid) {
      next.price = 'Enter ฿0 for a free workshop or a valid THB price.';
    }
    if (!hasValidSlot) {
      next.slots = 'Add at least 1 date with 1 start time.';
    }
    if (
      targetStatus === 'published' &&
      isPaidListing &&
      !promptPayQr?.qrImageUrl?.trim()
    ) {
      next.promptPayQr =
        'Upload your Static PromptPay QR before publishing a paid workshop (or click SAVE to keep as a draft).';
    }
    return next;
  };

  const scrollToFirstError = (nextErrors: FormErrors) => {
    if (nextErrors.images) {
      photosRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (nextErrors.title || nextErrors.customCategory) {
      basicsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (!nextErrors.title && nextErrors.customCategory) {
        customCategoryInputRef.current?.focus();
      }
    } else if (nextErrors.neighborhood || nextErrors.meetingPoint) {
      locationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (nextErrors.price) {
      pricingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (nextErrors.slots) {
      scheduleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (nextErrors.promptPayQr) {
      promptPayRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSubmit = async (targetStatus: WorkshopStatus) => {
    setSubmitError(null);
    const nextErrors = validate(targetStatus);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      scrollToFirstError(nextErrors);
      return;
    }

    const cleanTagline = tagline.trim();
    const cleanNeighborhood =
      (isOtherNeighborhood ? customNeighborhood : neighborhood).trim() ||
      'Bangkok';
    const resolvedMapPos = getNeighborhoodMapPos(
      cleanNeighborhood,
      isEditMode &&
        existingWorkshop?.mapPos &&
        !isPresetNeighborhood(cleanNeighborhood)
        ? existingWorkshop.mapPos
        : { x: 50, y: 50 }
    );

    const cleanCustomCategoryLabel =
      category === 'Other' ? customCategoryLabel.trim() || undefined : undefined;
    const effectiveCategoryLabel = cleanCustomCategoryLabel || category;
    const roundedPrice = Math.max(0, Math.round(parsedPrice));

    const cleanAbout = {
      intro:
        cleanTagline ||
        `Join ${hostName.trim() || defaultStudioName} for a small-group ${title.trim()} experience in ${cleanNeighborhood}.`,
      steps: steps.filter(
        (s) => s.title.trim().length > 0 || s.description.trim().length > 0
      ),
      included: included.map((i) => i.trim()).filter(Boolean),
      takeHome: takeHome.trim() || undefined,
      goodToKnow: goodToKnow.map((g) => g.trim()).filter(Boolean),
    };

    const resolvedTagline =
      cleanTagline ||
      `Hands-on ${effectiveCategoryLabel.toLowerCase()} workshop in ${cleanNeighborhood}.`;

    const resolvedYouthNote = youthAllowed
      ? roundedPrice === 0
        ? 'Free for ages 8–17'
        : '50% off for ages 8–17'
      : 'Adults only (18+)';

    if (isSupabaseConfigured) {
      setIsSubmitting(true);
      try {
        const dbInput = {
          title: title.trim(),
          tagline: resolvedTagline,
          category,
          customCategoryLabel: cleanCustomCategoryLabel,
          neighborhood: cleanNeighborhood,
          meetingPoint: meetingPoint.trim(),
          meetingNote: meetingNote.trim() || undefined,
          level,
          price: roundedPrice,
          youthAllowed,
          youthPrice: youthAllowed ? Math.round(roundedPrice / 2) : roundedPrice,
          youthNote: resolvedYouthNote,
          durationHours,
          maxGroupSize,
          cancellationPolicy,
          images,
          about: cleanAbout,
          promptPayQr: promptPayQr?.qrImageUrl ? promptPayQr : null,
          status: targetStatus,
          slots,
        };

        const result =
          isEditMode && existingWorkshop?.id
            ? await updateListingWithSessions(existingWorkshop.id, dbInput)
            : await createListingWithSessions(dbInput);

        if (result.error || !result.listing) {
          setSubmitError(
            result.error || 'Unable to save workshop. Please try again.'
          );
          return;
        }

        await refreshPublicListings();
        showToast(
          targetStatus === 'published'
            ? isEditMode
              ? 'Workshop changes published'
              : 'Workshop published to Discover'
            : 'Workshop saved as draft'
        );
        navigate('/host');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Local demo fallback when Supabase is not configured
    const payload: CreateHostWorkshopInput = {
      title: title.trim(),
      category,
      customCategoryLabel: cleanCustomCategoryLabel,
      hostName: hostName.trim() || defaultStudioName,
      hostBio: hostBio.trim() || undefined,
      neighborhood: cleanNeighborhood,
      meetingPoint: meetingPoint.trim(),
      meetingNote: meetingNote.trim() || undefined,
      tagline: resolvedTagline,
      level,
      price: roundedPrice,
      youthAllowed,
      youthNote: resolvedYouthNote,
      durationHours,
      maxGroupSize,
      mapPos: resolvedMapPos,
      images,
      slots,
      about: cleanAbout,
      cancellationPolicy: formatCancellationPolicyLabel(cancellationPolicy),
      status: targetStatus,
      promptPayQr: promptPayQr?.qrImageUrl ? promptPayQr : undefined,
    };

    if (isEditMode && slug) {
      updateHostWorkshop(slug, payload);
    } else {
      createHostWorkshop(payload);
    }

    navigate('/host');
  };

  // Editable list helpers
  const updateStep = (
    idx: number,
    field: 'title' | 'description',
    val: string
  ) => {
    setSteps((prev) =>
      prev.map((step, i) => (i === idx ? { ...step, [field]: val } : step))
    );
  };

  const addStep = () => {
    setSteps((prev) => [...prev, { title: '', description: '' }]);
  };

  const removeStep = (idx: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateListItem = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    idx: number,
    val: string
  ) => {
    setter((prev) => prev.map((item, i) => (i === idx ? val : item)));
  };

  const addListItem = (setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    setter((prev) => [...prev, '']);
  };

  const removeListItem = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    idx: number
  ) => {
    setter((prev) => prev.filter((_, i) => i !== idx));
  };

  const errorCount = Object.keys(errors).length;
  const activePolicyMeta =
    CANCELLATION_OPTIONS.find((opt) => opt.value === cancellationPolicy) ??
    CANCELLATION_OPTIONS[0];
  const minAllowedGroupSize = Math.max(1, maxBookedSeats || 2);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between border-b border-border/70 bg-background px-5 pb-3 pt-5">
        <button
          type="button"
          onClick={() => navigate('/host')}
          aria-label="Back to Host Studio"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:bg-secondary active:scale-95"
        >
          <ArrowLeft size={18} />
        </button>

        <h1 className="gs-title text-[26px] text-foreground">
          {isEditMode ? 'Edit Workshop' : 'New Workshop'}
        </h1>

        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
            isEditMode
              ? existingWorkshop?.status === 'paused'
                ? 'bg-slate-100 text-slate-600'
                : 'bg-brand/20 text-brand-foreground'
              : 'bg-secondary text-muted-foreground'
          }`}
        >
          {isEditMode
            ? existingWorkshop?.status === 'paused'
              ? 'Paused'
              : 'Live'
            : 'Draft'}
        </span>
      </header>

      {/* Scrollable Form Body */}
      <div className="flex-1 space-y-6 overflow-y-auto px-5 pb-8 pt-5">
        {/* Section 1: Cover Photos */}
        <section ref={photosRef} className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="gs-title text-[24px] text-foreground">
              Cover photos
            </h2>
            <span className="text-[11px] font-semibold text-muted-foreground">
              1–3 photos
            </span>
          </div>
          <CoverPhotoPicker
            images={images}
            onChange={(next) => {
              setImages(next);
              if (next.length > 0 && errors.images) {
                setErrors((prev) => {
                  const copy = { ...prev };
                  delete copy.images;
                  return copy;
                });
              }
            }}
            error={errors.images}
          />
        </section>

        <div className="h-px bg-border/70" />

        {/* Section 2: Workshop Basics */}
        <section ref={basicsRef} className="space-y-4">
          <h2 className="gs-title text-[24px] text-foreground">
            Workshop basics
          </h2>

          {/* Title */}
          <div>
            <label
              htmlFor="host-workshop-title"
              className="block text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground"
            >
              Title <span className="text-destructive">*</span>
            </label>
            <input
              id="host-workshop-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (e.target.value.trim() && errors.title) {
                  setErrors((prev) => {
                    const copy = { ...prev };
                    delete copy.title;
                    return copy;
                  });
                }
              }}
              placeholder="e.g. Matcha Whisking Lab"
              className={`mt-1.5 w-full rounded-2xl border bg-white px-4 py-3 text-[15px] font-semibold text-foreground placeholder:font-normal placeholder:text-muted-foreground/65 focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground ${
                errors.title
                  ? 'border-destructive focus:border-destructive'
                  : 'border-border focus:border-ink'
              }`}
            />
            {errors.title && (
              <p className="mt-1.5 text-[12px] font-semibold text-destructive">
                {errors.title}
              </p>
            )}
          </div>

          {/* Category Pill Grid */}
          <div>
            <span className="block text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
              Category
            </span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {ALL_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      if (errors.customCategory) {
                        setErrors((prev) => {
                          const copy = { ...prev };
                          delete copy.customCategory;
                          return copy;
                        });
                      }
                    }}
                    aria-pressed={active}
                    className={`flex items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-[13px] font-bold transition active:scale-95 ${
                      active
                        ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                        : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
                    }`}
                  >
                    <CategoryIcon
                      category={cat}
                      size={15}
                      className={
                        active ? 'text-[var(--brand)]' : 'text-muted-foreground'
                      }
                    />
                    <span>{cat}</span>
                  </button>
                );
              })}

              {/* Other custom category pill */}
              <button
                type="button"
                onClick={() => {
                  shouldFocusCustomCategoryRef.current = true;
                  setCategory('Other');
                  if (category === 'Other') {
                    customCategoryInputRef.current?.focus();
                  }
                }}
                aria-pressed={category === 'Other'}
                className={`col-span-3 flex items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-[13px] font-bold transition active:scale-95 ${
                  category === 'Other'
                    ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                    : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
                }`}
              >
                <CategoryIcon
                  category="Other"
                  size={15}
                  className={
                    category === 'Other'
                      ? 'text-[var(--brand)]'
                      : 'text-muted-foreground'
                  }
                />
                <span>Other</span>
              </button>
            </div>

            {category === 'Other' && (
              <div className="mt-3">
                <label
                  htmlFor="host-custom-category"
                  className="block text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground"
                >
                  Custom category <span className="text-destructive">*</span>
                </label>
                <input
                  ref={customCategoryInputRef}
                  id="host-custom-category"
                  type="text"
                  value={customCategoryLabel}
                  onChange={(e) => {
                    setCustomCategoryLabel(e.target.value);
                    if (e.target.value.trim() && errors.customCategory) {
                      setErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.customCategory;
                        return copy;
                      });
                    }
                  }}
                  placeholder="Enter workshop category (e.g. Perfume Making, ปั้นเซรามิก)"
                  aria-invalid={Boolean(errors.customCategory)}
                  aria-describedby={
                    errors.customCategory
                      ? 'host-custom-category-error'
                      : undefined
                  }
                  className={`mt-1.5 w-full rounded-2xl border bg-white px-4 py-3 text-[14px] font-medium text-foreground placeholder:text-muted-foreground/65 focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground ${
                    errors.customCategory
                      ? 'border-destructive focus:border-destructive'
                      : 'border-border focus:border-ink'
                  }`}
                />
                {errors.customCategory && (
                  <p
                    id="host-custom-category-error"
                    role="alert"
                    className="mt-1.5 text-[12px] font-semibold text-destructive"
                  >
                    {errors.customCategory}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Host / Studio Name */}
          <div>
            <label
              htmlFor="host-studio-name"
              className="block text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground"
            >
              Host / Studio name
            </label>
            <input
              id="host-studio-name"
              type="text"
              value={hostName}
              onChange={(e) => setHostName(e.target.value)}
              placeholder="e.g. Ari Clay Studio"
              className="mt-1.5 w-full rounded-2xl border border-border bg-white px-4 py-3 text-[14px] font-medium text-foreground placeholder:text-muted-foreground/65 focus:border-ink focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
            />
          </div>

          {/* Host / Studio Bio */}
          <div>
            <label
              htmlFor="host-studio-bio"
              className="block text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground"
            >
              Host / Studio bio
            </label>
            <textarea
              id="host-studio-bio"
              rows={2}
              value={hostBio}
              onChange={(e) => setHostBio(e.target.value)}
              placeholder="A quick intro about you or your studio shown on the workshop page."
              className="mt-1.5 w-full resize-none rounded-2xl border border-border bg-white px-4 py-3 text-[14px] leading-relaxed text-foreground placeholder:text-muted-foreground/65 focus:border-ink focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
            />
          </div>

          {/* Tagline / Description */}
          <div>
            <label
              htmlFor="host-tagline"
              className="block text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground"
            >
              Short tagline
            </label>
            <textarea
              id="host-tagline"
              rows={2}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="1–2 sentences describing the vibe and what guests will make or taste."
              className="mt-1.5 w-full resize-none rounded-2xl border border-border bg-white px-4 py-3 text-[14px] leading-relaxed text-foreground placeholder:text-muted-foreground/65 focus:border-ink focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
            />
          </div>

          {/* Skill Level */}
          <div>
            <span className="block text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
              Skill level
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {SKILL_LEVELS.map((opt) => {
                const active = level === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setLevel(opt)}
                    aria-pressed={active}
                    className={`rounded-full border px-3.5 py-2 text-[12px] font-bold transition active:scale-95 ${
                      active
                        ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                        : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <div className="h-px bg-border/70" />

        {/* Section 3: Location */}
        <section ref={locationRef} className="space-y-4">
          <h2 className="gs-title text-[24px] text-foreground">Location</h2>
          <LocationFields
            neighborhood={neighborhood}
            isOtherSelected={isOtherNeighborhood}
            customNeighborhood={customNeighborhood}
            meetingPoint={meetingPoint}
            meetingNote={meetingNote}
            neighborhoodError={errors.neighborhood}
            meetingPointError={errors.meetingPoint}
            onSelectPresetNeighborhood={(presetName) => {
              setIsOtherNeighborhood(false);
              setNeighborhood(presetName);
              if (errors.neighborhood) {
                setErrors((prev) => {
                  const copy = { ...prev };
                  delete copy.neighborhood;
                  return copy;
                });
              }
            }}
            onSelectOtherNeighborhood={() => {
              setIsOtherNeighborhood(true);
              setNeighborhood(customNeighborhood);
              if (errors.neighborhood) {
                setErrors((prev) => {
                  const copy = { ...prev };
                  delete copy.neighborhood;
                  return copy;
                });
              }
            }}
            onChangeCustomNeighborhood={(val) => {
              setCustomNeighborhood(val);
              setNeighborhood(val);
              if (val.trim() && errors.neighborhood) {
                setErrors((prev) => {
                  const copy = { ...prev };
                  delete copy.neighborhood;
                  return copy;
                });
              }
            }}
            onChangeMeetingPoint={(val) => {
              setMeetingPoint(val);
              if (val.trim() && errors.meetingPoint) {
                setErrors((prev) => {
                  const copy = { ...prev };
                  delete copy.meetingPoint;
                  return copy;
                });
              }
            }}
            onChangeMeetingNote={setMeetingNote}
          />
        </section>

        <div className="h-px bg-border/70" />

        {/* Section 4: Pricing, Duration, Group Size & Cancellation Policy */}
        <section ref={pricingRef} className="space-y-4">
          <h2 className="gs-title text-[24px] text-foreground">
            Pricing &amp; group size
          </h2>

          {/* Adult Price */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="host-price"
                className="block text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground"
              >
                Price per adult (THB) <span className="text-destructive">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setPriceStr('0');
                  setErrors((prev) => {
                    const copy = { ...prev };
                    delete copy.price;
                    delete copy.promptPayQr;
                    return copy;
                  });
                }}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition active:scale-95 ${
                  isFreeListing
                    ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)]'
                    : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
                }`}
              >
                Set Free (฿0)
              </button>
            </div>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[16px] font-extrabold text-foreground">
                ฿
              </span>
              <input
                id="host-price"
                type="number"
                inputMode="numeric"
                min={0}
                step={50}
                value={priceStr}
                onChange={(e) => {
                  setPriceStr(e.target.value);
                  const raw = e.target.value.trim();
                  const num = raw === '' ? Number.NaN : Number(raw);
                  if (!Number.isNaN(num) && num >= 0) {
                    setErrors((prev) => {
                      const copy = { ...prev };
                      delete copy.price;
                      if (Math.round(num) === 0) {
                        delete copy.promptPayQr;
                      }
                      return copy;
                    });
                  }
                }}
                placeholder="0 for free, or 850"
                className={`w-full rounded-2xl border bg-white py-3 pl-9 pr-4 text-[16px] font-bold text-foreground focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground ${
                  errors.price
                    ? 'border-destructive focus:border-destructive'
                    : 'border-border focus:border-ink'
                }`}
              />
            </div>

            {isFreeListing && (
              <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[12px] font-bold text-emerald-700">
                <ShieldCheck size={13} />
                <span>Free · auto-confirms without PromptPay</span>
              </p>
            )}

            {errors.price && (
              <p className="mt-1.5 text-[12px] font-semibold text-destructive">
                {errors.price}
              </p>
            )}
          </div>

          {/* Youth Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-3xl border border-border bg-secondary/50 px-4 py-3.5">
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-foreground">
                {isFreeListing
                  ? 'Allow Youth (8–17)'
                  : 'Allow Youth (8–17) at 50% off'}
              </p>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                {youthAllowed
                  ? isFreeListing
                    ? 'Youth ticket: Free for ages 8–17'
                    : isPaidListing
                      ? `Youth ticket: ${formatPrice(youthPreviewPrice)} per guest`
                      : 'Set an adult price to calculate youth ticket'
                  : 'Adults only (18+)'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={youthAllowed}
              aria-label="Allow Youth ages 8 to 17"
              onClick={() => setYouthAllowed((v) => !v)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                youthAllowed ? 'bg-brand' : 'bg-border'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  youthAllowed ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Duration Quick Pills */}
          <div>
            <span className="block text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
              Duration
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {DURATION_OPTIONS.map((opt) => {
                const active = durationHours === opt.hours;
                return (
                  <button
                    key={opt.hours}
                    type="button"
                    onClick={() => setDurationHours(opt.hours)}
                    aria-pressed={active}
                    className={`rounded-full border px-3.5 py-2 text-[13px] font-bold transition active:scale-95 ${
                      active
                        ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                        : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Max Group Size Stepper */}
          <div className="flex items-center justify-between rounded-3xl border border-border bg-card px-4 py-3">
            <div>
              <p className="text-[13px] font-bold text-foreground">
                Max group size
              </p>
              <p className="text-[12px] text-muted-foreground">
                {maxBookedSeats > 0
                  ? `Min ${maxBookedSeats} (booked seats) · up to 30`
                  : 'Guests per session (2–30)'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setMaxGroupSize((n) => Math.max(minAllowedGroupSize, n - 1))
                }
                disabled={maxGroupSize <= minAllowedGroupSize}
                aria-label="Decrease max group size"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-secondary text-foreground transition hover:bg-border/70 active:scale-95 disabled:opacity-40"
              >
                <Minus size={15} />
              </button>
              <span className="min-w-[2rem] text-center text-[16px] font-extrabold text-foreground">
                {maxGroupSize}
              </span>
              <button
                type="button"
                onClick={() => setMaxGroupSize((n) => Math.min(30, n + 1))}
                disabled={maxGroupSize >= 30}
                aria-label="Increase max group size"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-ink bg-ink text-ink-foreground transition hover:opacity-90 active:scale-95 disabled:opacity-40"
              >
                <Plus size={15} />
              </button>
            </div>
          </div>

          {/* Per-Listing Cancellation Policy Selector */}
          <div>
            <span className="block text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
              Cancellation Policy
            </span>
            <div
              className="mt-2 grid grid-cols-2 gap-2"
              role="radiogroup"
              aria-label="Cancellation Policy"
            >
              {CANCELLATION_OPTIONS.map((opt) => {
                const active = cancellationPolicy === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setCancellationPolicy(opt.value)}
                    className={`rounded-2xl border px-3 py-2.5 text-center text-[12px] font-bold transition active:scale-95 ${
                      active
                        ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                        : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[12px] text-muted-foreground">
              {activePolicyMeta.helper}
            </p>
          </div>
        </section>

        <div className="h-px bg-border/70" />

        {/* Section 5: Schedule & Sessions */}
        <section ref={scheduleRef} className="space-y-3">
          <h2 className="gs-title text-[24px] text-foreground">
            Schedule &amp; sessions
          </h2>
          <SlotBuilder
            slots={slots}
            bookedCountsBySlot={bookedCountsBySlot}
            onChange={(next) => {
              setSlots(next);
              const valid = Object.values(next).some((t) => t.length > 0);
              if (valid && errors.slots) {
                setErrors((prev) => {
                  const copy = { ...prev };
                  delete copy.slots;
                  return copy;
                });
              }
            }}
            error={errors.slots}
          />
        </section>

        <div className="h-px bg-border/70" />

        {/* Section 5.5: Static PromptPay Checkout QR */}
        <section
          ref={promptPayRef}
          className="space-y-3"
          aria-label="Static PromptPay Checkout QR"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="gs-title text-[24px] text-foreground">
              PromptPay checkout QR
            </h2>
            <span
              className={`text-[11px] font-semibold ${
                isPaidListing ? 'text-foreground' : 'text-emerald-700'
              }`}
            >
              {isPaidListing
                ? 'Required to publish · Optional for drafts'
                : 'Optional · Free listing'}
            </span>
          </div>

          <PromptPayQrUploader
            value={promptPayQr}
            onChange={(next) => {
              setPromptPayQr(next);
              if (next?.qrImageUrl && errors.promptPayQr) {
                setErrors((prev) => {
                  const copy = { ...prev };
                  delete copy.promptPayQr;
                  return copy;
                });
              }
            }}
            accountNamePlaceholder={hostName.trim() || defaultStudioName}
            idPrefix="workshop-promptpay-qr"
            error={errors.promptPayQr}
            hintText={
              isFreeListing
                ? 'Not required for free (฿0) workshops — guests confirm immediately without a PromptPay transfer.'
                : 'Shown as a Static PromptPay QR on checkout — guests scan and transfer directly to your account.'
            }
          />
        </section>

        <div className="h-px bg-border/70" />

        {/* Section 6: What Guests Should Know (Collapsible, pre-filled) */}
        <section className="rounded-3xl border border-border bg-secondary/40 p-4">
          <button
            type="button"
            onClick={() => setShowKnowDetails((v) => !v)}
            aria-expanded={showKnowDetails}
            className="flex w-full items-center justify-between text-left"
          >
            <div>
              <h2 className="gs-title text-[22px] text-foreground">
                What guests should know
              </h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Pre-filled with editable steps, inclusions &amp; tips
              </p>
            </div>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-card text-foreground shadow-xs">
              {showKnowDetails ? (
                <ChevronUp size={16} />
              ) : (
                <ChevronDown size={16} />
              )}
            </span>
          </button>

          {showKnowDetails && (
            <div className="mt-4 space-y-5 border-t border-border/70 pt-4">
              {/* What will I do? */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                    What will I do?
                  </span>
                  <button
                    type="button"
                    onClick={addStep}
                    className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1 text-[11px] font-bold text-foreground shadow-xs hover:bg-secondary"
                  >
                    <Plus size={12} />
                    Add step
                  </button>
                </div>

                {steps.map((step, idx) => (
                  <div
                    key={`step-${idx}`}
                    className="space-y-2 rounded-2xl border border-border bg-card p-3"
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand/25 text-[11px] font-extrabold text-brand-foreground">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={step.title}
                        onChange={(e) => updateStep(idx, 'title', e.target.value)}
                        placeholder="Step title"
                        className="min-w-0 flex-1 rounded-xl border border-border bg-white px-2.5 py-1.5 text-[13px] font-semibold text-foreground focus:border-ink focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
                      />
                      {steps.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeStep(idx)}
                          aria-label={`Remove step ${idx + 1}`}
                          className="p-1 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={step.description}
                      onChange={(e) =>
                        updateStep(idx, 'description', e.target.value)
                      }
                      placeholder="Short description of this step"
                      className="w-full rounded-xl border border-border bg-white px-3 py-1.5 text-[12px] text-foreground focus:border-ink focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
                    />
                  </div>
                ))}
              </div>

              {/* What's included? */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                    What&apos;s included?
                  </span>
                  <button
                    type="button"
                    onClick={() => addListItem(setIncluded)}
                    className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1 text-[11px] font-bold text-foreground shadow-xs hover:bg-secondary"
                  >
                    <Plus size={12} />
                    Add item
                  </button>
                </div>
                {included.map((item, idx) => (
                  <div key={`inc-${idx}`} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item}
                      onChange={(e) =>
                        updateListItem(setIncluded, idx, e.target.value)
                      }
                      placeholder="Included item"
                      className="min-w-0 flex-1 rounded-2xl border border-border bg-white px-3.5 py-2 text-[13px] text-foreground focus:border-ink focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
                    />
                    {included.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeListItem(setIncluded, idx)}
                        aria-label={`Remove included item ${idx + 1}`}
                        className="p-1.5 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* What will I take home? */}
              <div>
                <label
                  htmlFor="host-take-home"
                  className="block text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground"
                >
                  What will I take home?
                </label>
                <input
                  id="host-take-home"
                  type="text"
                  value={takeHome}
                  onChange={(e) => setTakeHome(e.target.value)}
                  placeholder="e.g. Two handmade bowls or printed recipe cards"
                  className="mt-1.5 w-full rounded-2xl border border-border bg-white px-3.5 py-2.5 text-[13px] text-foreground focus:border-ink focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
                />
              </div>

              {/* Good to know */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                    Good to know
                  </span>
                  <button
                    type="button"
                    onClick={() => addListItem(setGoodToKnow)}
                    className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-1 text-[11px] font-bold text-foreground shadow-xs hover:bg-secondary"
                  >
                    <Plus size={12} />
                    Add tip
                  </button>
                </div>
                {goodToKnow.map((item, idx) => (
                  <div key={`gtk-${idx}`} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item}
                      onChange={(e) =>
                        updateListItem(setGoodToKnow, idx, e.target.value)
                      }
                      placeholder="Helpful note for guests"
                      className="min-w-0 flex-1 rounded-2xl border border-border bg-white px-3.5 py-2 text-[13px] text-foreground focus:border-ink focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
                    />
                    {goodToKnow.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeListItem(setGoodToKnow, idx)}
                        aria-label={`Remove note ${idx + 1}`}
                        className="p-1.5 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Sticky Footer CTA Bar */}
      <footer className="shrink-0 border-t border-border bg-background/95 px-5 pb-5 pt-3 backdrop-blur-xs">
        {!isStudioApproved && (
          <div className="mb-2.5 flex items-start gap-2 rounded-2xl border border-amber-300/80 bg-amber-50 px-3 py-2 text-[11px] font-semibold leading-snug text-amber-950">
            <Clock size={14} className="mt-0.5 shrink-0 text-amber-700" />
            <span>
              {studioVerificationStatus === 'rejected'
                ? 'Host Verification needs updates before publishing. Click SAVE to keep your draft or update your Studio in Host Onboarding.'
                : 'Host Verification pending — click SAVE to draft now. Publishing unlocks once approved.'}
            </span>
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="mb-2.5 flex items-start gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-[12px] font-semibold text-destructive"
          >
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {errorCount > 0 && (
          <p className="mb-2.5 text-center text-[12px] font-semibold text-destructive">
            Please fix {errorCount} highlighted{' '}
            {errorCount === 1 ? 'field' : 'fields'} above to continue.
          </p>
        )}

        <div className="flex items-center gap-2.5">
          {isEditMode && existingWorkshop?.status !== 'paused' ? (
            <>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => navigate('/host')}
                className="gs-btn flex-[0.85] border border-border bg-background px-4 text-[13px] text-foreground hover:bg-secondary disabled:opacity-50"
              >
                CANCEL
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleSubmit('published')}
                className="gs-btn flex-[1.35] bg-brand px-4 text-[13px] text-brand-foreground shadow-sm hover:brightness-[0.98] disabled:opacity-50"
              >
                {isSubmitting ? 'SAVING...' : 'SAVE CHANGES'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleSubmit('paused')}
                className="gs-btn flex-[0.9] border border-border bg-background px-3.5 text-[12px] text-foreground hover:bg-secondary disabled:opacity-50"
              >
                {isSubmitting ? 'SAVING...' : 'SAVE'}
              </button>
              <button
                type="button"
                disabled={isSubmitting || !isStudioApproved}
                title={
                  !isStudioApproved
                    ? 'Host Verification approval is required before publishing'
                    : undefined
                }
                onClick={() => void handleSubmit('published')}
                className="gs-btn flex-[1.3] bg-brand px-4 text-[13px] text-brand-foreground shadow-sm hover:brightness-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isSubmitting ? 'PUBLISHING...' : 'PUBLISH WORKSHOP'}
              </button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
