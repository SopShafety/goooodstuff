import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import {
  ALL_CATEGORIES,
  extractBangkokDateAndTime,
  getPresetPhotoForCategory,
} from '../data/activities';
import { formatPaymentMethodLabel } from '../utils/payment';
import type {
  ActivityCategory,
  Booking,
  BookingStatus,
  CancellationPolicy,
} from '../types';

export type DbBookingStatus =
  | 'pending_verification'
  | 'confirmed'
  | 'checked_in'
  | 'rejected'
  | 'cancelled_refund_pending'
  | 'refunded'
  | 'cancelled';

export type DbBookingPaymentMethod = 'free' | 'promptpay' | 'walk_in';

export interface DbBookingSessionSummary {
  id: string;
  starts_at: string;
  ends_at: string;
  capacity: number;
  booked_seats: number;
  status: string;
}

export interface DbBookingListingSummary {
  id: string;
  slug: string;
  title: string;
  category: string;
  custom_category_label: string | null;
  neighborhood: string;
  meeting_point: string;
  duration_hours: number | string;
  images: unknown;
}

export interface DbBookingStudioSummary {
  id: string;
  name: string;
}

export interface DbBookingRow {
  id: string;
  ticket_code: string;
  session_id: string;
  listing_id: string;
  studio_id: string;
  guest_user_id: string | null;
  guest_name: string;
  guest_contact: string;
  guest_note: string | null;
  adults: number;
  youths: number;
  seat_count: number;
  unit_price_snapshot: number;
  youth_price_snapshot: number;
  subtotal: number;
  total: number;
  cancellation_policy_snapshot: CancellationPolicy;
  payment_method: DbBookingPaymentMethod;
  transfer_slip_path: string | null;
  rejection_reason: string | null;
  is_walk_in: boolean;
  status: DbBookingStatus;
  checked_in_at: string | null;
  cancelled_at: string | null;
  refunded_at: string | null;
  created_at: string;
  updated_at: string;
  session?: DbBookingSessionSummary | DbBookingSessionSummary[] | null;
  listing?: DbBookingListingSummary | DbBookingListingSummary[] | null;
  studio?: DbBookingStudioSummary | DbBookingStudioSummary[] | null;
}

export interface LiveBooking extends Booking {
  source: 'supabase' | 'local';
  sessionId: string;
  listingId: string;
  studioId: string;
  startsAt: string;
  endsAt: string;
  dbStatus: DbBookingStatus;
  dbPaymentMethod: DbBookingPaymentMethod;
  cancellationPolicySnapshot: CancellationPolicy;
  transferSlipPath?: string | null;
  rejectionReason?: string | null;
  cancelledAt?: string | null;
  refundedAt?: string | null;
}

export interface CreateFreeBookingParams {
  sessionId: string;
  adults: number;
  youths: number;
  guestName: string;
  guestContact: string;
  guestNote?: string | null;
}

export interface BookingStatusDisplay {
  code: DbBookingStatus | BookingStatus;
  label: string;
  shortLabel: string;
  tone: 'confirmed' | 'pending' | 'checked_in' | 'warning' | 'destructive' | 'neutral';
  isTicketIssued: boolean;
}

const VALID_CATEGORIES = new Set<string>([...ALL_CATEGORIES, 'Other']);

function unwrapJoin<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function resolveCategory(raw: string | undefined): ActivityCategory {
  if (raw && VALID_CATEGORIES.has(raw)) {
    return raw as ActivityCategory;
  }
  return 'Other';
}

function resolveImageUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  const base = import.meta.env?.BASE_URL ?? '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = trimmed.startsWith('/') ? trimmed.slice(1) : trimmed;
  if (normalizedBase !== '/' && trimmed.startsWith(normalizedBase)) {
    return trimmed;
  }
  return `${normalizedBase}${cleanPath}`;
}

function extractCoverImage(
  rawImages: unknown,
  category: ActivityCategory,
  title: string
): string {
  if (Array.isArray(rawImages)) {
    for (const item of rawImages) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      if (typeof obj.url === 'string' && obj.url.trim()) {
        return resolveImageUrl(obj.url);
      }
    }
  }
  return getPresetPhotoForCategory(category, title).url;
}

function computeDurationLabel(
  durationHoursRaw: number | string | undefined,
  startsAt?: string,
  endsAt?: string
): string {
  let hours = Number(durationHoursRaw);
  if ((!hours || Number.isNaN(hours)) && startsAt && endsAt) {
    const diffMs = new Date(endsAt).getTime() - new Date(startsAt).getTime();
    if (!Number.isNaN(diffMs) && diffMs > 0) {
      hours = diffMs / (1000 * 60 * 60);
    }
  }
  if (!hours || Number.isNaN(hours) || hours <= 0) {
    return '2 hrs';
  }
  if (hours < 1) {
    return `${Math.max(15, Math.round(hours * 60))} min`;
  }
  if (hours === 1) return '1 hr';
  return `${Number.isInteger(hours) ? hours : Number(hours.toFixed(1))} hrs`;
}

export function mapDbStatusToTabStatus(status: DbBookingStatus): BookingStatus {
  switch (status) {
    case 'pending_verification':
    case 'confirmed':
      return 'upcoming';
    case 'checked_in':
      return 'completed';
    case 'rejected':
    case 'cancelled_refund_pending':
    case 'refunded':
    case 'cancelled':
      return 'cancelled';
  }
}

export function isLiveBooking(booking: Booking): booking is LiveBooking {
  return 'dbStatus' in booking && typeof (booking as LiveBooking).dbStatus === 'string';
}

export function getBookingStatusDisplay(
  booking: Booking | LiveBooking
): BookingStatusDisplay {
  if (isLiveBooking(booking)) {
    switch (booking.dbStatus) {
      case 'confirmed':
        return {
          code: 'confirmed',
          label: 'Confirmed',
          shortLabel: 'Confirmed',
          tone: 'confirmed',
          isTicketIssued: true,
        };
      case 'checked_in':
        return {
          code: 'checked_in',
          label: 'Checked In',
          shortLabel: 'Checked In',
          tone: 'checked_in',
          isTicketIssued: true,
        };
      case 'pending_verification':
        return {
          code: 'pending_verification',
          label: 'Awaiting Host Verification',
          shortLabel: 'Pending verification',
          tone: 'pending',
          isTicketIssued: false,
        };
      case 'rejected':
        return {
          code: 'rejected',
          label: 'Payment Rejected',
          shortLabel: 'Rejected',
          tone: 'destructive',
          isTicketIssued: false,
        };
      case 'cancelled_refund_pending':
        return {
          code: 'cancelled_refund_pending',
          label: 'Cancelled · Refund Pending',
          shortLabel: 'Refund pending',
          tone: 'warning',
          isTicketIssued: false,
        };
      case 'refunded':
        return {
          code: 'refunded',
          label: 'Refunded',
          shortLabel: 'Refunded',
          tone: 'neutral',
          isTicketIssued: false,
        };
      case 'cancelled':
        return {
          code: 'cancelled',
          label: 'Cancelled',
          shortLabel: 'Cancelled',
          tone: 'destructive',
          isTicketIssued: false,
        };
    }
  }

  switch (booking.status) {
    case 'completed':
      return {
        code: 'completed',
        label: 'Checked In',
        shortLabel: 'Checked In',
        tone: 'checked_in',
        isTicketIssued: true,
      };
    case 'cancelled':
      return {
        code: 'cancelled',
        label: 'Cancelled',
        shortLabel: 'Cancelled',
        tone: 'destructive',
        isTicketIssued: false,
      };
    default:
      return {
        code: 'upcoming',
        label: 'Confirmed · Upcoming',
        shortLabel: 'Confirmed',
        tone: 'confirmed',
        isTicketIssued: true,
      };
  }
}

export function formatBookingPaymentLabel(booking: Booking | LiveBooking): string {
  if (isLiveBooking(booking)) {
    switch (booking.dbPaymentMethod) {
      case 'free':
        return 'Free booking';
      case 'walk_in':
        return 'Walk-in Guest';
      case 'promptpay':
        return 'PromptPay';
    }
  }
  if (booking.totalPrice <= 0) {
    return 'Free booking';
  }
  return formatPaymentMethodLabel(booking.paymentMethod, booking.cardLast4);
}

export function mapDbBookingToLiveBooking(row: DbBookingRow): LiveBooking {
  const session = unwrapJoin(row.session);
  const listing = unwrapJoin(row.listing);
  const studio = unwrapJoin(row.studio);

  const startsAt = session?.starts_at ?? row.created_at;
  const endsAt = session?.ends_at ?? startsAt;
  const startBangkok = extractBangkokDateAndTime(startsAt);

  const category = resolveCategory(listing?.category);
  const title = listing?.title?.trim() || 'Local Listing';
  const neighborhood = listing?.neighborhood?.trim() || 'Bangkok';
  const meetingPoint = listing?.meeting_point?.trim() || neighborhood;

  return {
    id: row.id,
    ticketCode: row.ticket_code,
    activitySlug: listing?.slug ?? '',
    activityTitle: title,
    activityImage: extractCoverImage(listing?.images, category, title),
    category,
    customCategoryLabel:
      category === 'Other'
        ? listing?.custom_category_label?.trim() || undefined
        : undefined,
    neighborhood,
    meetingPoint,
    hostName: studio?.name?.trim() || 'Local Studio',
    date: startBangkok.dateIso,
    time: startBangkok.time,
    durationLabel: computeDurationLabel(
      listing?.duration_hours,
      startsAt,
      endsAt
    ),
    adults: row.adults,
    youths: row.youths,
    unitAdultPrice: row.unit_price_snapshot,
    unitYouthPrice: row.youth_price_snapshot,
    totalPrice: row.total,
    guestName: row.guest_name,
    guestContact: row.guest_contact,
    guestNote: row.guest_note ?? undefined,
    notes: row.guest_note ?? undefined,
    isWalkIn: row.is_walk_in,
    paymentMethod: 'promptpay',
    status: mapDbStatusToTabStatus(row.status),
    checkedIn: row.status === 'checked_in' || Boolean(row.checked_in_at),
    checkedInAt: row.checked_in_at ?? undefined,
    createdAt: row.created_at,
    source: 'supabase',
    sessionId: row.session_id,
    listingId: row.listing_id,
    studioId: row.studio_id,
    startsAt,
    endsAt,
    dbStatus: row.status,
    dbPaymentMethod: row.payment_method,
    cancellationPolicySnapshot: row.cancellation_policy_snapshot,
    transferSlipPath: row.transfer_slip_path,
    rejectionReason: row.rejection_reason,
    cancelledAt: row.cancelled_at,
    refundedAt: row.refunded_at,
  };
}

const BOOKING_DETAIL_SELECT = `
  id,
  ticket_code,
  session_id,
  listing_id,
  studio_id,
  guest_user_id,
  guest_name,
  guest_contact,
  guest_note,
  adults,
  youths,
  seat_count,
  unit_price_snapshot,
  youth_price_snapshot,
  subtotal,
  total,
  cancellation_policy_snapshot,
  payment_method,
  transfer_slip_path,
  rejection_reason,
  is_walk_in,
  status,
  checked_in_at,
  cancelled_at,
  refunded_at,
  created_at,
  updated_at,
  session:sessions (
    id,
    starts_at,
    ends_at,
    capacity,
    booked_seats,
    status
  ),
  listing:listings (
    id,
    slug,
    title,
    category,
    custom_category_label,
    neighborhood,
    meeting_point,
    duration_hours,
    images
  ),
  studio:studios (
    id,
    name
  )
`;

export async function createFreeBooking(
  params: CreateFreeBookingParams,
  client: SupabaseClient | null = supabase
): Promise<{ booking: DbBookingRow | null; error: string | null }> {
  if (!client) {
    return { booking: null, error: 'Supabase is not configured.' };
  }

  const { data, error } = await client.rpc('create_free_booking', {
    p_session_id: params.sessionId,
    p_adults: params.adults,
    p_youths: params.youths,
    p_guest_name: params.guestName.trim(),
    p_guest_contact: params.guestContact.trim(),
    p_guest_note: params.guestNote?.trim() || null,
  });

  if (error) {
    return { booking: null, error: error.message };
  }

  if (!data) {
    return { booking: null, error: 'Unable to create booking. Please try again.' };
  }

  return {
    booking: data as unknown as DbBookingRow,
    error: null,
  };
}

export async function fetchMyBookings(
  client: SupabaseClient | null = supabase
): Promise<{ bookings: LiveBooking[]; error: string | null }> {
  if (!client) {
    return { bookings: [], error: null };
  }

  const {
    data: { user },
    error: userError,
  } = await client.auth.getUser();

  if (userError) {
    return { bookings: [], error: userError.message };
  }
  if (!user) {
    return { bookings: [], error: null };
  }

  const { data, error } = await client
    .from('bookings')
    .select(BOOKING_DETAIL_SELECT)
    .eq('guest_user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return { bookings: [], error: error.message };
  }

  const rows = (data ?? []) as unknown as DbBookingRow[];
  return {
    bookings: rows.map(mapDbBookingToLiveBooking),
    error: null,
  };
}

export async function fetchBookingById(
  bookingId: string,
  client: SupabaseClient | null = supabase
): Promise<{ booking: LiveBooking | null; error: string | null }> {
  const cleanId = bookingId.trim();
  if (!client || !cleanId) {
    return { booking: null, error: null };
  }

  const { data, error } = await client
    .from('bookings')
    .select(BOOKING_DETAIL_SELECT)
    .eq('id', cleanId)
    .maybeSingle();

  if (error) {
    return { booking: null, error: error.message };
  }

  if (!data) {
    return { booking: null, error: null };
  }

  return {
    booking: mapDbBookingToLiveBooking(data as unknown as DbBookingRow),
    error: null,
  };
}
