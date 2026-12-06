import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ALL_CATEGORIES,
  DISCOVER_DATES,
  getPresetPhotoForCategory,
} from '../data/activities';
import { fetchPublishedListings } from '../services/listingsService';
import { useAuth, type ProfileDbPatch } from './AuthContext';
import type {
  Activity,
  ActivityCategory,
  ActivityImage,
  AddWalkInGuestInput,
  Booking,
  BudgetTier,
  CreateBookingInput,
  CreateHostWorkshopInput,
  DurationBucket,
  HostOnboardingInput,
  Listing,
  PromptPayQrConfig,
  SignUpOnboardingInput,
  TimeOfDay,
  UserProfile,
  UserRole,
} from '../types';

export const FAVORITE_NEIGHBORHOODS: string[] = [
  'Ari',
  'Phrom Phong',
  'Thonglor',
  'Sathorn',
  'Talad Noi',
  'Bang Krachao',
  'Saphan Khwai',
  'Phra Nakhon',
];

export function parseCustomCategories(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

function sanitizeCustomCategories(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

export interface PersonalizationScore {
  score: number;
  matchedInterest: boolean;
  matchedArea: boolean;
}

export function getPersonalizationScore(
  activity: Activity,
  profile: UserProfile
): PersonalizationScore {
  const matchedPresetInterest = Array.isArray(profile.interests)
    ? profile.interests.includes(activity.category)
    : false;

  const customLabelNorm =
    activity.customCategoryLabel?.trim().toLowerCase() ?? '';
  const titleNorm = activity.title.trim().toLowerCase();
  const taglineNorm = activity.tagline.trim().toLowerCase();

  const matchedCustomInterest =
    Array.isArray(profile.customCategories) &&
    profile.customCategories.length > 0 &&
    profile.customCategories.some((rawCustom) => {
      const customNorm = rawCustom.trim().toLowerCase();
      if (!customNorm) return false;
      if (
        customLabelNorm &&
        (customLabelNorm.includes(customNorm) ||
          customNorm.includes(customLabelNorm))
      ) {
        return true;
      }
      if (activity.category === 'Other') {
        return (
          titleNorm.includes(customNorm) || taglineNorm.includes(customNorm)
        );
      }
      return false;
    });

  const matchedInterest = matchedPresetInterest || matchedCustomInterest;

  const activityArea = activity.neighborhood.trim().toLowerCase();
  const matchedArea = Array.isArray(profile.savedAreas)
    ? profile.savedAreas.some((area) => {
        const areaNorm = area.trim().toLowerCase();
        return (
          areaNorm.length > 0 &&
          (areaNorm === activityArea || activityArea.includes(areaNorm))
        );
      })
    : false;

  const score = (matchedInterest ? 2 : 0) + (matchedArea ? 1 : 0);
  return { score, matchedInterest, matchedArea };
}

const STORAGE_KEY = 'goooodstuff_poc_v1';

interface PersistedState {
  bookings: Booking[];
  savedSlugs: string[];
  profile: UserProfile;
  hostWorkshops: Activity[];
  hostPromptPayQr: PromptPayQrConfig | null;
}

const DEFAULT_PROFILE: UserProfile = {
  name: 'Panisara',
  tagline: 'Bangkok · Curious explorer',
  email: 'panisara@example.com',
  phone: '+66 81 234 5678',
  role: 'explorer',
  isAuthenticated: false,
  interests: ['Craft', 'Food', 'Wellness'],
  savedAreas: ['Ari', 'Phrom Phong', 'Thonglor'],
  onboardingCompleted: false,
};

const DEFAULT_STATE: PersistedState = {
  bookings: [],
  savedSlugs: [],
  profile: DEFAULT_PROFILE,
  hostWorkshops: [],
  hostPromptPayQr: null,
};

export function sanitizePromptPayQr(
  raw: unknown
): PromptPayQrConfig | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const candidate = raw as Partial<PromptPayQrConfig>;
  const qrImageUrl =
    typeof candidate.qrImageUrl === 'string'
      ? candidate.qrImageUrl.trim()
      : '';
  if (!qrImageUrl) return undefined;
  const accountName =
    typeof candidate.accountName === 'string' && candidate.accountName.trim()
      ? candidate.accountName.trim()
      : undefined;
  const promptPayId =
    typeof candidate.promptPayId === 'string' && candidate.promptPayId.trim()
      ? candidate.promptPayId.trim()
      : undefined;
  return {
    qrImageUrl,
    ...(accountName ? { accountName } : {}),
    ...(promptPayId ? { promptPayId } : {}),
  };
}

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function loadInitialState(): PersistedState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const rawProfile =
      parsed.profile && typeof parsed.profile === 'object'
        ? (parsed.profile as Partial<UserProfile>)
        : {};
    const role: UserRole = rawProfile.role === 'host' ? 'host' : 'explorer';
    const contact =
      typeof rawProfile.contact === 'string' && rawProfile.contact.trim()
        ? rawProfile.contact.trim()
        : undefined;
    const studioName =
      typeof rawProfile.studioName === 'string' && rawProfile.studioName.trim()
        ? rawProfile.studioName.trim()
        : undefined;
    const hostBio =
      typeof rawProfile.hostBio === 'string' && rawProfile.hostBio.trim()
        ? rawProfile.hostBio.trim()
        : undefined;
    const customCategories = sanitizeCustomCategories(
      rawProfile.customCategories
    );

    return {
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
      savedSlugs: Array.isArray(parsed.savedSlugs) ? parsed.savedSlugs : [],
      profile: {
        ...DEFAULT_PROFILE,
        ...rawProfile,
        role,
        isAuthenticated: Boolean(rawProfile.isAuthenticated),
        ...(contact ? { contact } : { contact: undefined }),
        ...(studioName ? { studioName } : { studioName: undefined }),
        ...(hostBio ? { hostBio } : { hostBio: undefined }),
        interests: Array.isArray(rawProfile.interests)
          ? rawProfile.interests
          : DEFAULT_PROFILE.interests,
        ...(customCategories
          ? { customCategories }
          : { customCategories: undefined }),
        savedAreas: Array.isArray(rawProfile.savedAreas)
          ? rawProfile.savedAreas
          : DEFAULT_PROFILE.savedAreas,
      },
      hostWorkshops: Array.isArray(parsed.hostWorkshops)
        ? parsed.hostWorkshops
        : [],
      hostPromptPayQr: sanitizePromptPayQr(parsed.hostPromptPayQr) ?? null,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function generateTicketCode(): string {
  const num = Math.floor(10000 + Math.random() * 90000);
  return `GS-${num}`;
}

function generateBookingId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `bk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || 'workshop';
}

function generateUniqueSlug(
  title: string,
  existingWorkshops: Activity[],
  publicListings: Listing[] = []
): string {
  const base = slugifyTitle(title);
  const taken = new Set<string>([
    ...publicListings.map((a) => a.slug),
    ...existingWorkshops.map((w) => w.slug),
  ]);
  if (!taken.has(base)) return base;

  for (let i = 2; i < 100; i++) {
    const candidate = `${base}-${i}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-${Date.now().toString(36).slice(-4)}`;
}

function computeBudgetTier(price: number): BudgetTier {
  if (price <= 600) return '฿';
  if (price <= 1050) return '฿฿';
  return '฿฿฿';
}

function computeDurationLabel(hours: number): string {
  if (hours < 1) {
    return `${Math.max(15, Math.round(hours * 60))} min`;
  }
  if (hours === 1) return '1 hr';
  return `${Number.isInteger(hours) ? hours : Number(hours.toFixed(1))} hrs`;
}

function computeDurationBucket(hours: number): DurationBucket {
  if (hours <= 1) return 'Under 1 hr';
  if (hours <= 2) return '1–2 hr';
  return '2+ hr';
}

function computeTimeOfDay(timeStr: string): TimeOfDay {
  const hour = Number.parseInt(timeStr.split(':')[0] ?? '14', 10);
  if (Number.isNaN(hour)) return 'Afternoon';
  if (hour < 12) return 'Morning';
  if (hour < 17) return 'Afternoon';
  return 'Evening';
}

function formatNextSlotLabel(dateIso: string, timeStr: string): string {
  const parts = dateIso.split('-').map(Number);
  if (parts.length === 3 && !parts.some((n) => Number.isNaN(n))) {
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return `${WEEKDAYS_SHORT[d.getDay()]} ${timeStr}`;
  }
  return timeStr;
}

function normalizeSlots(
  rawSlots: Record<string, string[]>
): Record<string, string[]> {
  const cleaned: Record<string, string[]> = {};
  for (const [dateIso, times] of Object.entries(rawSlots)) {
    if (!dateIso || !Array.isArray(times)) continue;
    const validTimes = Array.from(
      new Set(times.map((t) => t.trim()).filter(Boolean))
    ).sort();
    if (validTimes.length > 0) {
      cleaned[dateIso] = validTimes;
    }
  }
  if (Object.keys(cleaned).length === 0) {
    const fallbackDate = DISCOVER_DATES[0]?.iso ?? '2026-08-20';
    cleaned[fallbackDate] = ['14:00'];
  }
  return cleaned;
}

function getFallbackImageForCategory(
  category: ActivityCategory,
  title: string
): ActivityImage {
  return getPresetPhotoForCategory(category, title);
}

function buildHostWorkshopActivity(
  slug: string,
  input: CreateHostWorkshopInput,
  existing?: Activity
): Activity {
  const cleanTitle = input.title.trim() || 'Untitled Workshop';
  const cleanPrice = Math.max(0, Math.round(input.price));
  const cleanDuration = Math.max(0.5, input.durationHours || 2);
  const cleanMaxGroup = Math.max(1, Math.round(input.maxGroupSize || 8));
  const cleanSlots = normalizeSlots(input.slots);
  const sortedDates = Object.keys(cleanSlots).sort();
  const defaultDate = sortedDates[0] ?? DISCOVER_DATES[0]?.iso ?? '2026-08-20';
  const defaultTime = cleanSlots[defaultDate]?.[0] ?? '14:00';

  const validImages = input.images.filter((img) => img.url && img.url.trim());
  const images: ActivityImage[] =
    validImages.length > 0
      ? validImages
      : [getFallbackImageForCategory(input.category, cleanTitle)];

  const youthPrice = input.youthAllowed
    ? Math.round(cleanPrice / 2)
    : cleanPrice;

  const mapPos = {
    x: Math.max(5, Math.min(95, input.mapPos?.x ?? 50)),
    y: Math.max(5, Math.min(95, input.mapPos?.y ?? 50)),
  };

  // Keep newly created workshops close (0.7–1.3 km) so they match "Near me".
  const distanceKm = Number(
    (
      0.7 +
      Math.min(0.6, Math.hypot(mapPos.x - 50, mapPos.y - 50) * 0.01)
    ).toFixed(1)
  );

  const neighborhood = input.neighborhood.trim() || 'Bangkok';
  const hostName = input.hostName.trim() || 'Local Host';
  const customCategoryLabel =
    input.category === 'Other'
      ? input.customCategoryLabel?.trim() || undefined
      : undefined;
  const displayCategoryLower = (
    customCategoryLabel || input.category
  ).toLowerCase();

  return {
    slug,
    title: cleanTitle,
    tagline:
      input.tagline.trim() ||
      `Hands-on ${displayCategoryLower} workshop in ${neighborhood}.`,
    category: input.category,
    customCategoryLabel,
    neighborhood,
    meetingPoint: input.meetingPoint.trim() || neighborhood,
    meetingNote: input.meetingNote?.trim() || undefined,
    hostName,
    hostBio:
      input.hostBio?.trim() ||
      `Local ${displayCategoryLower} host sharing hands-on sessions in ${neighborhood}, Bangkok.`,
    price: cleanPrice,
    youthPrice,
    youthAllowed: input.youthAllowed,
    youthNote:
      input.youthNote?.trim() ||
      (input.youthAllowed ? '50% off for ages 8–17' : 'Adults only (18+)'),
    budgetTier: computeBudgetTier(cleanPrice),
    durationHours: cleanDuration,
    durationLabel: computeDurationLabel(cleanDuration),
    durationBucket: computeDurationBucket(cleanDuration),
    maxGroupSize: cleanMaxGroup,
    groupSizeLabel: `Max ${cleanMaxGroup}`,
    rating: existing?.rating ?? 5.0,
    reviewCount: existing?.reviewCount ?? 0,
    distanceKm,
    timeOfDay: computeTimeOfDay(defaultTime),
    nextSlotLabel: formatNextSlotLabel(defaultDate, defaultTime),
    defaultDate,
    defaultTime,
    slots: cleanSlots,
    mapPos,
    images,
    about: {
      intro:
        input.about.intro.trim() ||
        input.tagline.trim() ||
        `Join ${hostName} for a small-group ${cleanTitle} session in ${neighborhood}.`,
      steps: input.about.steps.filter((s) => s.title.trim() || s.description.trim()),
      included: input.about.included.map((i) => i.trim()).filter(Boolean),
      takeHome: input.about.takeHome?.trim() || undefined,
      goodToKnow: input.about.goodToKnow.map((g) => g.trim()).filter(Boolean),
    },
    reviews: existing?.reviews ?? [],
    cancellationPolicy:
      input.cancellationPolicy?.trim() ||
      'Free cancellation up to 24 hours before start time.',
    level: input.level?.trim() || 'All levels',
    isHostCreated: true,
    status: input.status,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
    promptPayQr: sanitizePromptPayQr(input.promptPayQr),
  };
}

export interface AppStoreContextValue {
  bookings: Booking[];
  savedSlugs: string[];
  profile: UserProfile;
  hostWorkshops: Activity[];
  publishedHostWorkshops: Activity[];
  allActivities: Activity[];
  listingsLoading: boolean;
  listingsError: string | null;
  refreshPublicListings: () => Promise<void>;
  hostPromptPayQr: PromptPayQrConfig | null;
  toast: string | null;
  getActivity: (slug: string | undefined) => Activity | undefined;
  toggleSave: (slug: string) => boolean;
  isSaved: (slug: string) => boolean;
  createBooking: (data: CreateBookingInput) => Booking;
  cancelBooking: (id: string) => void;
  checkInBooking: (id: string) => void;
  getBookingById: (id: string | undefined) => Booking | undefined;
  getBookingsForActivity: (slug: string) => Booking[];
  createHostWorkshop: (input: CreateHostWorkshopInput) => Activity;
  updateHostWorkshop: (
    slug: string,
    input: CreateHostWorkshopInput
  ) => Activity | undefined;
  toggleHostWorkshopStatus: (slug: string) => void;
  deleteHostWorkshop: (slug: string) => void;
  addWalkInGuest: (input: AddWalkInGuestInput) => Booking;
  setHostPromptPayQr: (config: PromptPayQrConfig | null) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  completeSignUpOnboarding: (input: SignUpOnboardingInput) => void;
  completeHostOnboarding: (input: HostOnboardingInput) => void;
  loginUser: (contact?: string) => void;
  signOut: () => void;
  showToast: (msg: string) => void;
  clearToast: () => void;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const {
    isSupabaseConfigured,
    authLoading,
    user,
    dbProfile,
    dbStudio,
    saveProfileToDb,
    saveStudioToDb,
    signOutAuth,
  } = useAuth();

  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const stateRef = useRef(state);
  stateRef.current = state;

  const [publicListings, setPublicListings] = useState<Listing[]>([]);
  const publicListingsRef = useRef(publicListings);
  publicListingsRef.current = publicListings;
  const [listingsLoading, setListingsLoading] = useState<boolean>(
    isSupabaseConfigured
  );
  const [listingsError, setListingsError] = useState<string | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const isFirstPersistRef = useRef(true);

  const refreshPublicListings = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setPublicListings([]);
      setListingsLoading(false);
      setListingsError(null);
      return;
    }

    setListingsLoading(true);
    setListingsError(null);
    const { listings, error } = await fetchPublishedListings();
    if (error) {
      setListingsError(error);
    } else {
      setPublicListings(listings);
    }
    setListingsLoading(false);
  }, [isSupabaseConfigured]);

  // Load published Listings & upcoming Sessions directly from Postgres on mount
  // (works publicly via anon key without logging in)
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setListingsLoading(false);
      return;
    }
    void refreshPublicListings();
  }, [isSupabaseConfigured, refreshPublicListings]);

  const clearToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  // Hydrate AppStore profile from Supabase Auth + public.profiles / public.studios
  useEffect(() => {
    if (!isSupabaseConfigured || authLoading) return;

    if (!user) {
      setState((prev) => {
        if (!prev.profile.id) return prev;
        return {
          ...prev,
          profile: {
            ...prev.profile,
            id: undefined,
            isAdmin: false,
            studioId: undefined,
            studioVerificationStatus: undefined,
            studioRejectionNote: undefined,
            isAuthenticated: false,
          },
        };
      });
      return;
    }

    if (!dbProfile) return;

    const validCategories = new Set<string>(ALL_CATEGORIES);
    const hydratedInterests = (dbProfile.interests ?? []).filter(
      (item): item is ActivityCategory => validCategories.has(item)
    );
    const hydratedCustom = sanitizeCustomCategories(dbProfile.custom_categories);
    const hydratedAreas = Array.isArray(dbProfile.favorite_neighborhoods)
      ? dbProfile.favorite_neighborhoods
      : [];
    const dbContact = dbProfile.contact_phone_or_line?.trim() || undefined;
    const dbEmail = dbProfile.email?.trim() || user.email || '';
    const displayName =
      dbProfile.display_name.trim() ||
      dbEmail.split('@')[0] ||
      DEFAULT_PROFILE.name;

    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        id: user.id,
        name: displayName,
        email: dbEmail || prev.profile.email,
        phone:
          dbContact && /^[+\d]/.test(dbContact) ? dbContact : prev.profile.phone,
        contact: dbContact ?? (dbEmail || undefined),
        isAdmin: Boolean(dbProfile.is_admin),
        role: dbStudio ? 'host' : 'explorer',
        studioId: dbStudio?.id,
        studioName: dbStudio?.name,
        hostBio: dbStudio?.bio || undefined,
        studioVerificationStatus: dbStudio?.verification_status,
        studioRejectionNote: dbStudio?.rejection_note ?? null,
        tagline: dbStudio
          ? `${dbStudio.name} · Bangkok host`
          : 'Bangkok · Curious explorer',
        interests: hydratedInterests,
        customCategories: hydratedCustom,
        savedAreas: hydratedAreas,
        isAuthenticated: true,
        onboardingCompleted: Boolean(dbProfile.onboarding_completed),
      },
    }));
  }, [isSupabaseConfigured, authLoading, user, dbProfile, dbStudio]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      if (!isFirstPersistRef.current) {
        showToast('Storage full — try smaller or fewer photos to save changes');
      }
    }
    isFirstPersistRef.current = false;
  }, [state, showToast]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const publishedHostWorkshops = useMemo(
    () => state.hostWorkshops.filter((w) => w.status !== 'paused'),
    [state.hostWorkshops]
  );

  // When Supabase is configured, public Discover loads 100% from Postgres (zero hardcoded samples).
  const allActivities = useMemo(
    () => (isSupabaseConfigured ? publicListings : publishedHostWorkshops),
    [isSupabaseConfigured, publicListings, publishedHostWorkshops]
  );

  const getActivity = useCallback(
    (slug: string | undefined): Activity | undefined => {
      if (!slug) return undefined;
      if (isSupabaseConfigured) {
        return (
          publicListings.find((l) => l.slug === slug) ??
          state.hostWorkshops.find((w) => w.slug === slug)
        );
      }
      return state.hostWorkshops.find((w) => w.slug === slug);
    },
    [isSupabaseConfigured, publicListings, state.hostWorkshops]
  );

  const toggleSave = useCallback((slug: string): boolean => {
    let added = false;
    setState((prev) => {
      const exists = prev.savedSlugs.includes(slug);
      added = !exists;
      const savedSlugs = exists
        ? prev.savedSlugs.filter((s) => s !== slug)
        : [...prev.savedSlugs, slug];
      return { ...prev, savedSlugs };
    });
    return added;
  }, []);

  const isSaved = useCallback(
    (slug: string): boolean => state.savedSlugs.includes(slug),
    [state.savedSlugs]
  );

  const createBooking = useCallback((data: CreateBookingInput): Booking => {
    const fallbackName = stateRef.current.profile.name || 'Guest';
    const paymentMethod = data.paymentMethod === 'card' ? 'card' : 'promptpay';
    const cardLast4 =
      paymentMethod === 'card'
        ? data.cardLast4?.replace(/\D/g, '').slice(-4) || undefined
        : undefined;
    const newBooking: Booking = {
      ...data,
      paymentMethod,
      cardLast4,
      guestName: data.guestName?.trim() || fallbackName,
      guestContact:
        data.guestContact?.trim() ||
        data.guestPhone?.trim() ||
        data.guestEmail?.trim() ||
        undefined,
      isWalkIn: data.isWalkIn ?? false,
      id: generateBookingId(),
      ticketCode: generateTicketCode(),
      status: data.status ?? 'upcoming',
      checkedIn: false,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      bookings: [newBooking, ...prev.bookings],
    }));
    return newBooking;
  }, []);

  const cancelBooking = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === id ? { ...b, status: 'cancelled' } : b
      ),
    }));
  }, []);

  const checkInBooking = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === id
          ? {
              ...b,
              status: 'completed',
              checkedIn: true,
              checkedInAt: new Date().toISOString(),
            }
          : b
      ),
    }));
  }, []);

  const getBookingById = useCallback(
    (id: string | undefined): Booking | undefined => {
      if (!id) return undefined;
      return state.bookings.find((b) => b.id === id);
    },
    [state.bookings]
  );

  const getBookingsForActivity = useCallback(
    (slug: string): Booking[] =>
      state.bookings
        .filter((b) => b.activitySlug === slug)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.bookings]
  );

  const createHostWorkshop = useCallback(
    (input: CreateHostWorkshopInput): Activity => {
      const slug = generateUniqueSlug(
        input.title,
        stateRef.current.hostWorkshops,
        publicListingsRef.current
      );
      const created = buildHostWorkshopActivity(slug, input);
      setState((prev) => ({
        ...prev,
        hostWorkshops: [created, ...prev.hostWorkshops],
      }));
      showToast(
        created.status === 'paused'
          ? 'Workshop saved as paused'
          : 'Workshop published to Discover'
      );
      return created;
    },
    [showToast]
  );

  const updateHostWorkshop = useCallback(
    (slug: string, input: CreateHostWorkshopInput): Activity | undefined => {
      const existing = stateRef.current.hostWorkshops.find(
        (w) => w.slug === slug
      );
      if (!existing) return undefined;
      const updated = buildHostWorkshopActivity(slug, input, existing);
      setState((prev) => ({
        ...prev,
        hostWorkshops: prev.hostWorkshops.map((w) =>
          w.slug === slug ? updated : w
        ),
      }));
      showToast('Workshop updated');
      return updated;
    },
    [showToast]
  );

  const toggleHostWorkshopStatus = useCallback(
    (slug: string) => {
      const target = stateRef.current.hostWorkshops.find(
        (w) => w.slug === slug
      );
      if (!target) return;
      const nextStatus = target.status === 'paused' ? 'published' : 'paused';
      setState((prev) => ({
        ...prev,
        hostWorkshops: prev.hostWorkshops.map((w) =>
          w.slug === slug ? { ...w, status: nextStatus } : w
        ),
      }));
      showToast(
        nextStatus === 'published'
          ? 'Workshop published to Discover'
          : 'Workshop paused — hidden from Discover'
      );
    },
    [showToast]
  );

  const deleteHostWorkshop = useCallback(
    (slug: string) => {
      setState((prev) => ({
        ...prev,
        hostWorkshops: prev.hostWorkshops.filter((w) => w.slug !== slug),
        savedSlugs: prev.savedSlugs.filter((s) => s !== slug),
      }));
      showToast('Workshop deleted');
    },
    [showToast]
  );

  const addWalkInGuest = useCallback(
    (input: AddWalkInGuestInput): Booking => {
      const activity =
        publicListingsRef.current.find((l) => l.slug === input.activitySlug) ??
        stateRef.current.hostWorkshops.find(
          (w) => w.slug === input.activitySlug
        );

      const rawAdults = Math.max(0, Math.round(input.adults));
      const rawYouths =
        activity && !activity.youthAllowed
          ? 0
          : Math.max(0, Math.round(input.youth));
      const adults = rawAdults + rawYouths === 0 ? 1 : rawAdults;
      const youths = rawYouths;

      const unitAdultPrice = activity?.price ?? 0;
      const unitYouthPrice = activity?.youthPrice ?? unitAdultPrice;
      const totalPrice = adults * unitAdultPrice + youths * unitYouthPrice;
      const guestName = input.guestName.trim() || 'Walk-in Guest';
      const guestContact = input.guestContact?.trim() || undefined;
      const guestNote = input.guestNote?.trim() || undefined;
      const checkedIn = Boolean(input.checkInNow);
      const nowIso = new Date().toISOString();

      const newBooking: Booking = {
        id: generateBookingId(),
        ticketCode: generateTicketCode(),
        activitySlug: input.activitySlug,
        activityTitle: activity?.title ?? input.activitySlug,
        activityImage: activity?.images[0]?.url ?? '',
        category: activity?.category ?? 'Craft',
        customCategoryLabel:
          activity?.category === 'Other'
            ? activity.customCategoryLabel?.trim() || undefined
            : undefined,
        neighborhood: activity?.neighborhood ?? 'Bangkok',
        meetingPoint: activity?.meetingPoint ?? 'Studio',
        hostName: activity?.hostName ?? 'Host',
        date: input.dateIso,
        time: input.time,
        durationLabel: activity?.durationLabel ?? '2 hrs',
        adults,
        youths,
        unitAdultPrice,
        unitYouthPrice,
        totalPrice,
        guestName,
        guestContact,
        guestNote,
        notes: guestNote,
        isWalkIn: true,
        paymentMethod: 'promptpay',
        status: checkedIn ? 'completed' : 'upcoming',
        checkedIn,
        checkedInAt: checkedIn ? nowIso : undefined,
        createdAt: nowIso,
      };

      setState((prev) => ({
        ...prev,
        bookings: [newBooking, ...prev.bookings],
      }));

      showToast(
        checkedIn
          ? `${guestName} added & checked in`
          : `${guestName} added to guest list`
      );
      return newBooking;
    },
    [showToast]
  );

  const setHostPromptPayQr = useCallback(
    (config: PromptPayQrConfig | null) => {
      const sanitized = sanitizePromptPayQr(config) ?? null;
      setState((prev) => ({
        ...prev,
        hostPromptPayQr: sanitized,
      }));
      showToast(
        sanitized ? 'Host PromptPay QR saved' : 'Host PromptPay QR removed'
      );
    },
    [showToast]
  );

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          ...patch,
        },
      }));

      if (isSupabaseConfigured && user) {
        const dbPatch: ProfileDbPatch = {};
        if (patch.name !== undefined) {
          dbPatch.display_name = patch.name.trim();
        }
        if (patch.contact !== undefined) {
          dbPatch.contact_phone_or_line = patch.contact.trim() || null;
        }
        if (patch.interests !== undefined) {
          dbPatch.interests = patch.interests;
        }
        if ('customCategories' in patch) {
          dbPatch.custom_categories = patch.customCategories ?? [];
        }
        if (patch.savedAreas !== undefined) {
          dbPatch.favorite_neighborhoods = patch.savedAreas;
        }
        if (patch.onboardingCompleted !== undefined) {
          dbPatch.onboarding_completed = patch.onboardingCompleted;
        }
        if (Object.keys(dbPatch).length > 0) {
          void saveProfileToDb(dbPatch).then(({ error }) => {
            if (error) {
              showToast('Could not sync profile changes — please retry');
            }
          });
        }
      }
    },
    [isSupabaseConfigured, user, saveProfileToDb, showToast]
  );

  const completeSignUpOnboarding = useCallback(
    (input: SignUpOnboardingInput) => {
      const prevProfile = stateRef.current.profile;
      const cleanName = input.name.trim() || prevProfile.name || DEFAULT_PROFILE.name;
      const cleanContact = input.contact.trim();
      const role: UserRole = input.role === 'host' ? 'host' : 'explorer';
      const tagline =
        role === 'host'
          ? 'Bangkok · Workshop host'
          : 'Bangkok · Curious explorer';
      const interests = Array.from(new Set(input.interests));
      const customCategories = sanitizeCustomCategories(input.customCategories);
      const savedAreas = Array.from(
        new Set(input.savedAreas.map((a) => a.trim()).filter(Boolean))
      );

      const contactSync: Partial<UserProfile> = {};
      if (cleanContact) {
        contactSync.contact = cleanContact;
        if (cleanContact.includes('@')) {
          contactSync.email = cleanContact;
        } else if (/^[+\d]/.test(cleanContact)) {
          contactSync.phone = cleanContact;
        }
      }

      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          ...contactSync,
          name: cleanName,
          tagline,
          role,
          interests,
          customCategories,
          savedAreas,
          isAuthenticated: isSupabaseConfigured ? Boolean(user) : true,
          onboardingCompleted: true,
        },
      }));

      if (isSupabaseConfigured && user) {
        void saveProfileToDb({
          display_name: cleanName,
          contact_phone_or_line: cleanContact || null,
          interests,
          custom_categories: customCategories ?? [],
          favorite_neighborhoods: savedAreas,
          onboarding_completed: true,
        }).then(({ error }) => {
          if (error) {
            showToast('Could not save onboarding profile to Supabase');
          }
        });
      }

      const firstName = cleanName.split(/\s+/)[0] || cleanName;
      showToast(`Welcome to GOOOODSTUFF, ${firstName}!`);
    },
    [isSupabaseConfigured, user, saveProfileToDb, showToast]
  );

  const completeHostOnboarding = useCallback(
    (input: HostOnboardingInput) => {
      const prevProfile = stateRef.current.profile;
      const cleanName =
        input.name.trim() || prevProfile.name || DEFAULT_PROFILE.name;
      const cleanContact = input.contact.trim();
      const cleanStudioName =
        input.studioName.trim() || `${cleanName}'s Studio`;
      const cleanHostBio = input.hostBio?.trim() || undefined;
      const cleanPrimaryArea = input.primaryArea.trim() || 'Ari';
      const teachingCategories = Array.from(new Set(input.teachingCategories));
      const customCategories = sanitizeCustomCategories(input.customCategories);

      const contactSync: Partial<UserProfile> = {};
      if (cleanContact) {
        contactSync.contact = cleanContact;
        if (cleanContact.includes('@')) {
          contactSync.email = cleanContact;
        } else if (/^[+\d]/.test(cleanContact)) {
          contactSync.phone = cleanContact;
        }
      }

      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          ...contactSync,
          name: cleanName,
          role: 'host',
          studioName: cleanStudioName,
          hostBio: cleanHostBio,
          studioVerificationStatus: prev.profile.studioVerificationStatus ?? 'pending',
          savedAreas: [cleanPrimaryArea],
          interests: teachingCategories,
          customCategories,
          tagline: `${cleanStudioName} · Bangkok host`,
          isAuthenticated: isSupabaseConfigured ? Boolean(user) : true,
          onboardingCompleted: true,
        },
      }));

      if (isSupabaseConfigured && user) {
        void saveProfileToDb({
          display_name: cleanName,
          contact_phone_or_line: cleanContact || null,
          interests: teachingCategories,
          custom_categories: customCategories ?? [],
          favorite_neighborhoods: [cleanPrimaryArea],
          onboarding_completed: true,
        });
        void saveStudioToDb({
          name: cleanStudioName,
          bio: cleanHostBio ?? '',
          primary_neighborhood: cleanPrimaryArea,
          teaching_categories: teachingCategories,
          custom_categories: customCategories ?? [],
        });
      }

      clearToast();
    },
    [isSupabaseConfigured, user, saveProfileToDb, saveStudioToDb, clearToast]
  );

  const loginUser = useCallback(
    (contact?: string) => {
      const cleanContact = contact?.trim() || '';

      if (!cleanContact) {
        setState((prev) => ({
          ...prev,
          profile: {
            ...DEFAULT_PROFILE,
            contact: DEFAULT_PROFILE.email,
            interests: [...DEFAULT_PROFILE.interests],
            customCategories: undefined,
            savedAreas: [...DEFAULT_PROFILE.savedAreas],
            isAuthenticated: true,
            onboardingCompleted: true,
          },
        }));
        showToast(`Welcome back, ${DEFAULT_PROFILE.name}!`);
        return;
      }

      const currentProfile = stateRef.current.profile;
      const contactPatch: Partial<UserProfile> = {
        contact: cleanContact,
      };
      if (cleanContact.includes('@')) {
        contactPatch.email = cleanContact;
      } else if (/^[+\d]/.test(cleanContact)) {
        contactPatch.phone = cleanContact;
      }

      const displayName = currentProfile.name.trim() || DEFAULT_PROFILE.name;

      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          ...contactPatch,
          isAuthenticated: true,
          onboardingCompleted: true,
        },
      }));

      showToast(`Welcome back, ${displayName}!`);
    },
    [showToast]
  );

  const signOut = useCallback(() => {
    if (isSupabaseConfigured && user) {
      void signOutAuth();
    }
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        id: undefined,
        isAdmin: false,
        studioId: undefined,
        studioVerificationStatus: undefined,
        studioRejectionNote: undefined,
        isAuthenticated: false,
        onboardingCompleted: false,
      },
    }));
    showToast('Signed out');
  }, [isSupabaseConfigured, user, signOutAuth, showToast]);

  const value = useMemo<AppStoreContextValue>(
    () => ({
      bookings: state.bookings,
      savedSlugs: state.savedSlugs,
      profile: state.profile,
      hostWorkshops: state.hostWorkshops,
      publishedHostWorkshops,
      allActivities,
      listingsLoading,
      listingsError,
      refreshPublicListings,
      hostPromptPayQr: state.hostPromptPayQr,
      toast,
      getActivity,
      toggleSave,
      isSaved,
      createBooking,
      cancelBooking,
      checkInBooking,
      getBookingById,
      getBookingsForActivity,
      createHostWorkshop,
      updateHostWorkshop,
      toggleHostWorkshopStatus,
      deleteHostWorkshop,
      addWalkInGuest,
      setHostPromptPayQr,
      updateProfile,
      completeSignUpOnboarding,
      completeHostOnboarding,
      loginUser,
      signOut,
      showToast,
      clearToast,
    }),
    [
      state.bookings,
      state.savedSlugs,
      state.profile,
      state.hostWorkshops,
      publishedHostWorkshops,
      allActivities,
      listingsLoading,
      listingsError,
      refreshPublicListings,
      state.hostPromptPayQr,
      toast,
      getActivity,
      toggleSave,
      isSaved,
      createBooking,
      cancelBooking,
      checkInBooking,
      getBookingById,
      getBookingsForActivity,
      createHostWorkshop,
      updateHostWorkshop,
      toggleHostWorkshopStatus,
      deleteHostWorkshop,
      addWalkInGuest,
      setHostPromptPayQr,
      updateProfile,
      completeSignUpOnboarding,
      completeHostOnboarding,
      loginUser,
      signOut,
      showToast,
      clearToast,
    ]
  );

  return (
    <AppStoreContext.Provider value={value}>
      {children}
    </AppStoreContext.Provider>
  );
}

export function useAppStore(): AppStoreContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used within an AppStoreProvider');
  }
  return ctx;
}
