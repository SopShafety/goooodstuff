export type ActivityCategory =
  | 'Craft'
  | 'Food'
  | 'Culture'
  | 'Wellness'
  | 'Outdoor'
  | 'Social'
  | 'Other';

export type ListingCategory = ActivityCategory;

export type TimeOfDay = 'Morning' | 'Afternoon' | 'Evening';

export type BudgetTier = '฿' | '฿฿' | '฿฿฿';

export type DurationBucket = 'Under 1 hr' | '1–2 hr' | '2+ hr';

export type SortOption = 'for-you' | 'top-rated' | 'price-low' | 'soonest';

export type UserRole = 'explorer' | 'host';

export type WorkshopStatus = 'published' | 'paused';

export type ListingStatus = WorkshopStatus;

export type CancellationPolicy = 'free_24h' | 'non_refundable';

export type SessionStatus = 'open' | 'full' | 'cancelled';

export interface Session {
  id: string;
  listingId: string;
  startsAt: string;
  endsAt: string;
  /** Bangkok local date YYYY-MM-DD */
  dateIso: string;
  /** Bangkok local start time HH:mm */
  startTime: string;
  /** Bangkok local end time HH:mm */
  endTime: string;
  capacity: number;
  bookedSeats: number;
  remainingSeats: number;
  status: SessionStatus;
  cancelReason?: string | null;
}

export interface PromptPayQrConfig {
  qrImageUrl: string;
  accountName?: string;
  promptPayId?: string;
}

export interface ActivityImage {
  url: string;
  alt: string;
  caption?: string;
}

export type ListingImage = ActivityImage;

export interface PresetCoverPhoto extends ActivityImage {
  key: string;
  category: ActivityCategory;
}

export interface ActivityReview {
  id: string;
  author: string;
  initials: string;
  rating: number;
  date: string;
  text: string;
}

export type ListingReview = ActivityReview;

export interface ActivityAboutStep {
  title: string;
  description: string;
}

export type ListingAboutStep = ActivityAboutStep;

export interface ActivityAbout {
  intro: string;
  steps: ActivityAboutStep[];
  included: string[];
  takeHome?: string;
  goodToKnow: string[];
}

export type ListingAbout = ActivityAbout;

export interface Activity {
  /** Postgres UUID when loaded from Supabase */
  id?: string;
  /** Owning Studio UUID when loaded from Supabase */
  studioId?: string;
  slug: string;
  title: string;
  tagline: string;
  category: ActivityCategory;
  customCategoryLabel?: string;
  neighborhood: string;
  meetingPoint: string;
  meetingNote?: string;
  hostName: string;
  hostBio: string;
  price: number;
  youthPrice: number;
  youthAllowed: boolean;
  youthNote?: string;
  budgetTier: BudgetTier;
  durationHours: number;
  durationLabel: string;
  durationBucket: DurationBucket;
  maxGroupSize: number;
  groupSizeLabel: string;
  rating: number;
  reviewCount: number;
  distanceKm: number;
  featuredSpan?: boolean;
  timeOfDay: TimeOfDay;
  nextSlotLabel: string;
  defaultDate: string;
  defaultTime: string;
  /** Map of ISO date (YYYY-MM-DD) -> list of start times (HH:mm) derived from open Sessions */
  slots: Record<string, string[]>;
  /** Upcoming non-cancelled Sessions from Postgres */
  sessions?: Session[];
  /** Soonest upcoming Session (preferring open sessions with seats left) */
  nextSession?: Session;
  /** Live remaining seats for the soonest open Session (or total open seats) */
  remainingSeats?: number;
  /** Relative map coordinates in percent (0–100) for Bangkok map view */
  mapPos: { x: number; y: number };
  images: ActivityImage[];
  about: ActivityAbout;
  reviews: ActivityReview[];
  cancellationPolicy: string;
  cancellationPolicyCode?: CancellationPolicy;
  level?: string;
  isHostCreated?: boolean;
  status?: WorkshopStatus;
  createdAt?: string;
  promptPayQr?: PromptPayQrConfig;
}

/** Canonical GLOSSARY.md alias for Activity */
export type Listing = Activity;

export type BookingStatus = 'upcoming' | 'completed' | 'cancelled';

export type PaymentMethod = 'promptpay' | 'card';

export interface Booking {
  id: string;
  ticketCode: string;
  activitySlug: string;
  activityTitle: string;
  activityImage: string;
  category: ActivityCategory;
  customCategoryLabel?: string;
  neighborhood: string;
  meetingPoint: string;
  hostName: string;
  date: string; // ISO YYYY-MM-DD
  time: string; // HH:mm
  durationLabel: string;
  adults: number;
  youths: number;
  unitAdultPrice: number;
  unitYouthPrice: number;
  totalPrice: number;
  guestName: string;
  guestEmail?: string;
  guestPhone?: string;
  guestContact?: string;
  notes?: string;
  guestNote?: string;
  isWalkIn?: boolean;
  paymentMethod: PaymentMethod;
  cardLast4?: string;
  status: BookingStatus;
  checkedIn?: boolean;
  checkedInAt?: string;
  createdAt: string;
}

export type CreateBookingInput = Omit<
  Booking,
  'id' | 'ticketCode' | 'status' | 'createdAt' | 'checkedIn' | 'checkedInAt' | 'guestName'
> & {
  guestName?: string;
  status?: BookingStatus;
};

export interface CreateHostWorkshopInput {
  title: string;
  category: ActivityCategory;
  customCategoryLabel?: string;
  hostName: string;
  hostBio?: string;
  neighborhood: string;
  meetingPoint: string;
  meetingNote?: string;
  tagline: string;
  level?: string;
  price: number;
  youthAllowed: boolean;
  youthNote?: string;
  durationHours: number;
  maxGroupSize: number;
  mapPos: { x: number; y: number };
  images: ActivityImage[];
  slots: Record<string, string[]>;
  about: ActivityAbout;
  cancellationPolicy?: string;
  status: WorkshopStatus;
  promptPayQr?: PromptPayQrConfig;
}

export interface AddWalkInGuestInput {
  activitySlug: string;
  guestName: string;
  guestContact?: string;
  guestNote?: string;
  dateIso: string;
  time: string;
  adults: number;
  youth: number;
  checkInNow?: boolean;
}

export interface FilterState {
  search: string;
  selectedDate: string | null;
  categories: ActivityCategory[];
  timeOfDay: TimeOfDay[];
  budgetTiers: BudgetTier[];
  durationBuckets: DurationBucket[];
  sortBy: SortOption;
}

export interface SignUpOnboardingInput {
  name: string;
  contact: string;
  role: UserRole;
  interests: ActivityCategory[];
  customCategories?: string[];
  savedAreas: string[];
}

export interface HostOnboardingInput {
  name: string;
  contact: string;
  studioName: string;
  hostBio?: string;
  primaryArea: string;
  teachingCategories: ActivityCategory[];
  customCategories?: string[];
}

export type StudioVerificationStatus = 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  id?: string;
  name: string;
  tagline: string;
  email: string;
  phone: string;
  contact?: string;
  role?: UserRole;
  isAdmin?: boolean;
  studioId?: string;
  studioName?: string;
  hostBio?: string;
  studioVerificationStatus?: StudioVerificationStatus;
  studioRejectionNote?: string | null;
  isAuthenticated?: boolean;
  interests: ActivityCategory[];
  customCategories?: string[];
  savedAreas: string[];
  onboardingCompleted: boolean;
}

export interface DiscoverDateItem {
  iso: string;
  dayShort: string;
  dayNum: string;
  monthShort: string;
  label: string;
}
