import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Ban,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SearchX,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import { useAuth } from '../../store/AuthContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { fetchMyListingBySlug } from '../../services/hostListingsService';
import {
  createTransferSlipSignedUrl,
  isLiveBooking,
} from '../../services/bookingsService';
import {
  approveHostBooking,
  checkInHostBooking,
  fetchListingBookingsForHost,
  rejectHostBooking,
  type HostGuestBooking,
} from '../../services/hostGuestsService';
import {
  hostCancelSession,
  hostMarkBookingRefunded,
} from '../../services/cancellationService';
import { formatDateShort, formatPrice } from '../../data/activities';
import { createActivityNavState } from '../../utils/navigation';
import type { Activity, Booking, Session } from '../../types';
import { GuestRowCard } from '../../components/host/GuestRowCard';
import { AddWalkInModal } from '../../components/host/AddWalkInModal';

type HostStatusFilter =
  | 'all'
  | 'pending'
  | 'confirmed'
  | 'checked_in'
  | 'refund_pending'
  | 'rejected_cancelled';

const STATUS_FILTERS: Array<{ id: HostStatusFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'checked_in', label: 'Checked In' },
  { id: 'refund_pending', label: 'Refund Pending' },
  { id: 'rejected_cancelled', label: 'Rejected / Cancelled' },
];

const QUICK_SESSION_CANCEL_REASONS = [
  'Weather conditions',
  'Host unavailable / illness',
  'Venue maintenance issue',
];

const CSV_HEADERS = [
  'Ticket Code',
  'Guest Name',
  'Contact',
  'Date',
  'Time',
  'Adults',
  'Youth',
  'Total THB',
  'Status',
  'Source',
  'Note',
];

export function escapeCsvField(value: string | number | undefined | null): string {
  const str = value === undefined || value === null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function classifyBookingBucket(
  booking: Booking | HostGuestBooking
): Exclude<HostStatusFilter, 'all'> {
  if (isLiveBooking(booking)) {
    switch (booking.dbStatus) {
      case 'pending_verification':
        return 'pending';
      case 'confirmed':
        return 'confirmed';
      case 'checked_in':
        return 'checked_in';
      case 'cancelled_refund_pending':
        return 'refund_pending';
      case 'rejected':
      case 'refunded':
      case 'cancelled':
        return 'rejected_cancelled';
    }
  }
  if (booking.status === 'completed') return 'checked_in';
  if (booking.status === 'cancelled') return 'rejected_cancelled';
  return 'confirmed';
}

function isBookingOverdue(booking: Booking | HostGuestBooking): boolean {
  return 'isOverdueSlip' in booking && Boolean(booking.isOverdueSlip);
}

function formatStatusForCsv(booking: Booking | HostGuestBooking): string {
  if (isLiveBooking(booking)) {
    switch (booking.dbStatus) {
      case 'pending_verification':
        return 'Pending Verification';
      case 'confirmed':
        return 'Confirmed';
      case 'checked_in':
        return 'Checked In';
      case 'rejected':
        return 'Rejected';
      case 'cancelled_refund_pending':
        return 'Cancelled (Refund Pending)';
      case 'refunded':
        return 'Refunded';
      case 'cancelled':
        return 'Cancelled';
    }
  }
  if (booking.status === 'completed') return 'Checked In';
  if (booking.status === 'cancelled') return 'Cancelled';
  return 'Confirmed';
}

export function buildGuestListCsv(bookings: Array<Booking | HostGuestBooking>): string {
  const rows = [
    CSV_HEADERS.map(escapeCsvField).join(','),
    ...bookings.map((b) => {
      const contact =
        b.guestContact?.trim() ||
        b.guestPhone?.trim() ||
        b.guestEmail?.trim() ||
        '';
      const note = b.guestNote?.trim() || b.notes?.trim() || '';
      const source = b.isWalkIn ? 'Walk-in Guest' : 'Online';
      return [
        b.ticketCode,
        b.guestName?.trim() || 'Guest',
        contact,
        b.date,
        b.time,
        b.adults,
        b.youths,
        Math.round(b.totalPrice),
        formatStatusForCsv(b),
        source,
        note,
      ]
        .map(escapeCsvField)
        .join(',');
    }),
  ];
  return rows.join('\r\n');
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to textarea copy below
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export default function HostGuestsPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const {
    getActivity,
    getBookingsForActivity,
    checkInBooking: checkInLocalBooking,
    cancelBooking: cancelLocalBooking,
    showToast,
  } = useAppStore();
  const { user, authLoading } = useAuth();

  const localWorkshop = getActivity(slug);

  const [liveListing, setLiveListing] = useState<Activity | null>(null);
  const [liveBookings, setLiveBookings] = useState<HostGuestBooking[]>([]);
  const [loadingLive, setLoadingLive] = useState<boolean>(isSupabaseConfigured);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);

  const [selectedDate, setSelectedDate] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<HostStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState<Booking | null>(null);

  // Cancel Session modal state
  const [sessionToCancel, setSessionToCancel] = useState<Session | null>(null);
  const [sessionCancelReason, setSessionCancelReason] = useState('');
  const [sessionCancelError, setSessionCancelError] = useState<string | null>(
    null
  );
  const [cancellingSession, setCancellingSession] = useState(false);

  // Transfer Slip signed-URL viewer modal state
  const [slipBooking, setSlipBooking] = useState<HostGuestBooking | null>(null);
  const [slipSignedUrl, setSlipSignedUrl] = useState<string | null>(null);
  const [slipLoading, setSlipLoading] = useState(false);
  const [slipError, setSlipError] = useState<string | null>(null);
  const [slipRejectOpen, setSlipRejectOpen] = useState(false);
  const [slipRejectReason, setSlipRejectReason] = useState('');
  const [slipRejectError, setSlipRejectError] = useState<string | null>(null);

  const loadLiveGuestList = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!isSupabaseConfigured || !slug) {
        setLoadingLive(false);
        return;
      }
      if (authLoading) return;
      if (!user) {
        setLiveListing(null);
        setLiveBookings([]);
        setLoadingLive(false);
        return;
      }

      if (!opts?.silent) {
        setLoadingLive(true);
      }
      setLoadError(null);

      const listingRes = await fetchMyListingBySlug(slug);
      if (listingRes.error) {
        setLoadError(listingRes.error);
        setLoadingLive(false);
        return;
      }

      const foundListing = listingRes.listing;
      setLiveListing(foundListing);

      if (!foundListing?.id) {
        setLiveBookings([]);
        setLoadingLive(false);
        return;
      }

      const bookingsRes = await fetchListingBookingsForHost(foundListing.id);
      if (bookingsRes.error) {
        setLoadError(bookingsRes.error);
      } else {
        setLiveBookings(bookingsRes.bookings);
      }

      setLoadingLive(false);
    },
    [slug, authLoading, user]
  );

  useEffect(() => {
    void loadLiveGuestList();
  }, [loadLiveGuestList]);

  // Reset filters when switching workshops
  useEffect(() => {
    setSelectedDate('all');
    setStatusFilter('all');
    setSearchQuery('');
    setWalkInOpen(false);
    setBookingToCancel(null);
    setSlipBooking(null);
    setSessionToCancel(null);
    setSessionCancelReason('');
    setSessionCancelError(null);
  }, [slug]);

  // Escape to close modals
  useEffect(() => {
    if (!bookingToCancel && !slipBooking && !sessionToCancel) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (sessionToCancel && !cancellingSession) {
          setSessionToCancel(null);
          setSessionCancelError(null);
        } else if (slipBooking && busyBookingId !== slipBooking.id) {
          setSlipBooking(null);
        } else if (bookingToCancel) {
          setBookingToCancel(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [bookingToCancel, slipBooking, sessionToCancel, cancellingSession, busyBookingId]);

  const workshop = isSupabaseConfigured ? liveListing : localWorkshop;

  const allBookings = useMemo<Array<Booking | HostGuestBooking>>(() => {
    if (isSupabaseConfigured) return liveBookings;
    return workshop ? getBookingsForActivity(workshop.slug) : [];
  }, [liveBookings, workshop, getBookingsForActivity]);

  // Scheduled dates merged with any extra booking dates, sorted ascending
  const sessionDates = useMemo(() => {
    if (!workshop) return [];
    const dateSet = new Set<string>(Object.keys(workshop.slots));
    if (Array.isArray(workshop.sessions)) {
      for (const s of workshop.sessions) {
        if (s.dateIso) {
          dateSet.add(s.dateIso);
        }
      }
    }
    for (const b of allBookings) {
      if (b.date) dateSet.add(b.date);
    }
    return Array.from(dateSet).sort();
  }, [workshop, allBookings]);

  const sessionsForSelectedDate = useMemo(() => {
    if (!workshop?.sessions || selectedDate === 'all') return [];
    return workshop.sessions.filter((s) => s.dateIso === selectedDate);
  }, [workshop, selectedDate]);

  const sessionToCancelAffectedCount = useMemo(() => {
    if (!sessionToCancel) return 0;
    return liveBookings.filter(
      (b) =>
        b.sessionId === sessionToCancel.id &&
        (b.dbStatus === 'confirmed' || b.dbStatus === 'pending_verification')
    ).length;
  }, [sessionToCancel, liveBookings]);

  const bookingCountByDate = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const b of allBookings) {
      counts[b.date] = (counts[b.date] ?? 0) + 1;
    }
    return counts;
  }, [allBookings]);

  const dateScopedBookings = useMemo(() => {
    if (selectedDate === 'all') return allBookings;
    return allBookings.filter((b) => b.date === selectedDate);
  }, [allBookings, selectedDate]);

  // Summary metrics scoped to active date filter
  const summaryStats = useMemo(() => {
    let bookedSeats = 0;
    let checkedInBookings = 0;
    let revenue = 0;
    let pendingCount = 0;
    let overdueCount = 0;
    let refundPendingCount = 0;

    for (const b of dateScopedBookings) {
      const bucket = classifyBookingBucket(b);
      if (bucket !== 'rejected_cancelled' && bucket !== 'refund_pending') {
        bookedSeats += b.adults + b.youths;
        revenue += b.totalPrice;
      }
      if (bucket === 'checked_in') {
        checkedInBookings += 1;
      }
      if (bucket === 'pending') {
        pendingCount += 1;
        if (isBookingOverdue(b)) {
          overdueCount += 1;
        }
      }
      if (bucket === 'refund_pending') {
        refundPendingCount += 1;
      }
    }

    let capacityForScope = workshop?.maxGroupSize ?? 0;
    if (workshop?.sessions && workshop.sessions.length > 0) {
      const relevantSessions = workshop.sessions.filter(
        (s) =>
          s.status !== 'cancelled' &&
          (selectedDate === 'all' || s.dateIso === selectedDate)
      );
      if (relevantSessions.length > 0) {
        capacityForScope = relevantSessions.reduce(
          (sum, s) => sum + s.capacity,
          0
        );
      }
    }

    return {
      bookedSeats,
      capacityForScope,
      checkedInBookings,
      revenue,
      pendingCount,
      overdueCount,
      refundPendingCount,
    };
  }, [dateScopedBookings, workshop, selectedDate]);

  // Search-filtered bookings (before status filter so tab badges reflect live matches)
  const searchScopedBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return dateScopedBookings;
    return dateScopedBookings.filter((b) => {
      const haystack = [
        b.guestName,
        b.ticketCode,
        b.guestContact,
        b.guestEmail,
        b.guestPhone,
        b.guestNote,
        b.notes,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [dateScopedBookings, searchQuery]);

  const statusCounts = useMemo(() => {
    let pending = 0;
    let overduePending = 0;
    let confirmed = 0;
    let checked_in = 0;
    let refund_pending = 0;
    let rejected_cancelled = 0;

    for (const b of searchScopedBookings) {
      const bucket = classifyBookingBucket(b);
      if (bucket === 'pending') {
        pending += 1;
        if (isBookingOverdue(b)) overduePending += 1;
      } else if (bucket === 'confirmed') {
        confirmed += 1;
      } else if (bucket === 'checked_in') {
        checked_in += 1;
      } else if (bucket === 'refund_pending') {
        refund_pending += 1;
      } else {
        rejected_cancelled += 1;
      }
    }

    return {
      all: searchScopedBookings.length,
      pending,
      overduePending,
      confirmed,
      checked_in,
      refund_pending,
      rejected_cancelled,
    };
  }, [searchScopedBookings]);

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'all') return searchScopedBookings;
    return searchScopedBookings.filter(
      (b) => classifyBookingBucket(b) === statusFilter
    );
  }, [searchScopedBookings, statusFilter]);

  const openSlipViewer = useCallback(async (booking: HostGuestBooking) => {
    setSlipBooking(booking);
    setSlipSignedUrl(null);
    setSlipError(null);
    setSlipRejectOpen(false);
    setSlipRejectReason('');
    setSlipRejectError(null);

    if (!booking.transferSlipPath) {
      setSlipError('No Transfer Slip file is attached to this booking.');
      return;
    }

    setSlipLoading(true);
    const { signedUrl, error } = await createTransferSlipSignedUrl(
      booking.transferSlipPath,
      300
    );
    setSlipLoading(false);

    if (error || !signedUrl) {
      setSlipError(error || 'Unable to load private Transfer Slip.');
      return;
    }
    setSlipSignedUrl(signedUrl);
  }, []);

  const handleApproveBooking = async (booking: HostGuestBooking) => {
    setBusyBookingId(booking.id);
    const res = await approveHostBooking(booking.id);
    setBusyBookingId(null);

    if (res.error || !res.booking) {
      showToast(res.error || 'Could not approve booking');
      return;
    }

    if (slipBooking?.id === booking.id) {
      setSlipBooking(null);
    }

    showToast(
      `Approved ${booking.guestName?.trim() || 'Guest'} · Ticket unlocked`
    );
    await loadLiveGuestList({ silent: true });
  };

  const handleRejectBooking = async (
    booking: HostGuestBooking,
    reason: string
  ): Promise<boolean> => {
    setBusyBookingId(booking.id);
    const res = await rejectHostBooking(booking.id, reason);
    setBusyBookingId(null);

    if (res.error || !res.booking) {
      showToast(res.error || 'Could not reject booking');
      return false;
    }

    if (slipBooking?.id === booking.id) {
      setSlipBooking(null);
    }

    showToast(
      `Rejected ${booking.guestName?.trim() || 'Guest'} · Seats released`
    );
    await loadLiveGuestList({ silent: true });
    return true;
  };

  const handleCheckIn = async (booking: Booking | HostGuestBooking) => {
    if (isSupabaseConfigured && isLiveBooking(booking)) {
      setBusyBookingId(booking.id);
      const { booking: updated, error } = await checkInHostBooking(booking.id);
      setBusyBookingId(null);

      if (error || !updated) {
        showToast(error || 'Could not check in guest');
        return;
      }

      showToast(`Checked in ${booking.guestName?.trim() || 'Guest'}`);
      await loadLiveGuestList({ silent: true });
      return;
    }

    checkInLocalBooking(booking.id);
    showToast(`Checked in ${booking.guestName?.trim() || 'Guest'}`);
  };

  const handleConfirmCancel = (booking: Booking) => {
    cancelLocalBooking(booking.id);
    setBookingToCancel(null);
    showToast(`Cancelled & refunded ${booking.guestName?.trim() || 'Guest'}`);
  };

  const handleMarkRefunded = async (booking: HostGuestBooking) => {
    setBusyBookingId(booking.id);
    const res = await hostMarkBookingRefunded(booking.id);
    setBusyBookingId(null);

    if (res.error || !res.booking) {
      showToast(res.error || 'Could not mark booking refunded');
      return;
    }

    showToast(
      `Marked ${booking.guestName?.trim() || 'Guest'} refunded · Guest notified`
    );
    await loadLiveGuestList({ silent: true });
  };

  const handleConfirmCancelSession = async () => {
    if (!sessionToCancel) return;
    const trimmed = sessionCancelReason.trim();
    if (!trimmed) {
      setSessionCancelError('Please enter a cancellation reason.');
      return;
    }

    setCancellingSession(true);
    setSessionCancelError(null);
    const res = await hostCancelSession(sessionToCancel.id, trimmed);
    setCancellingSession(false);

    if (res.error) {
      setSessionCancelError(res.error);
      return;
    }

    const affected = res.bookings.length;
    setSessionToCancel(null);
    setSessionCancelReason('');
    setSessionCancelError(null);
    showToast(
      affected > 0
        ? `Session cancelled · ${affected} ${affected === 1 ? 'guest' : 'guests'} notified`
        : 'Session cancelled'
    );
    await loadLiveGuestList({ silent: true });
  };

  const requiresSignIn = isSupabaseConfigured && !authLoading && !user;

  if (requiresSignIn) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center bg-background px-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary text-foreground">
          <Lock size={24} />
        </div>
        <h1 className="gs-title mt-5 text-[28px] text-foreground">
          Sign in to view Guest List
        </h1>
        <p className="mt-2 max-w-[260px] text-[14px] leading-relaxed text-muted-foreground">
          Sign in as your Studio Host account to review Transfer Slips, add
          walk-in guests, and check people in.
        </p>
        <Link
          to="/login"
          className="gs-btn mt-6 w-full max-w-[260px] bg-brand px-6 text-brand-foreground shadow-sm"
        >
          SIGN IN
        </Link>
      </div>
    );
  }

  if (isSupabaseConfigured && (authLoading || loadingLive)) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-background px-8 text-center">
        <Loader2 size={26} className="animate-spin text-muted-foreground" />
        <p className="text-[13px] font-semibold text-muted-foreground">
          Loading Guest List…
        </p>
      </div>
    );
  }

  if (!workshop) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center bg-background px-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary text-foreground">
          <Users size={24} />
        </div>
        <h1 className="gs-title mt-5 text-[30px] text-foreground">
          Workshop not found
        </h1>
        <p className="mt-2 max-w-[260px] text-[14px] leading-relaxed text-muted-foreground">
          {loadError ||
            "We couldn't find this workshop's guest list. It may have been removed."}
        </p>
        <Link
          to="/host"
          className="gs-btn mt-6 w-full max-w-[260px] bg-brand px-6 text-brand-foreground shadow-sm"
        >
          BACK TO HOST STUDIO
        </Link>
      </div>
    );
  }

  const isPaused = workshop.status === 'paused';
  const hasFilteredGuests = filteredBookings.length > 0;

  const handleCopyCsv = async () => {
    if (!hasFilteredGuests) {
      showToast('No matching guests to copy');
      return;
    }
    const csv = buildGuestListCsv(filteredBookings);
    const copied = await copyTextToClipboard(csv);
    showToast(
      copied ? 'Guest list CSV copied' : 'Could not copy CSV to clipboard'
    );
  };

  const handleExportCsv = () => {
    if (!hasFilteredGuests) {
      showToast('No matching guests to export');
      return;
    }
    const csv = `\uFEFF${buildGuestListCsv(filteredBookings)}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${workshop.slug}-guests.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Exported guest list CSV');
  };

  const handleResetFilters = () => {
    setSelectedDate('all');
    setStatusFilter('all');
    setSearchQuery('');
  };

  const handleWalkInAdded = async (info: {
    date: string;
    checkedIn: boolean;
  }) => {
    if (selectedDate !== 'all' && info.date !== selectedDate) {
      setSelectedDate(info.date);
    }
    const expectedBucket: HostStatusFilter = info.checkedIn
      ? 'checked_in'
      : 'confirmed';
    if (statusFilter !== 'all' && statusFilter !== expectedBucket) {
      setStatusFilter('all');
    }
    if (searchQuery.trim()) {
      setSearchQuery('');
    }
    if (isSupabaseConfigured) {
      await loadLiveGuestList({ silent: true });
    }
  };

  const handleSlipModalReject = async () => {
    if (!slipBooking) return;
    const trimmed = slipRejectReason.trim();
    if (!trimmed) {
      setSlipRejectError('Please enter a reason for rejecting this slip.');
      return;
    }
    setSlipRejectError(null);
    await handleRejectBooking(slipBooking, trimmed);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between gap-2 px-5 pb-3 pt-5">
        <button
          type="button"
          onClick={() => navigate('/host')}
          aria-label="Back to Host Studio"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:bg-secondary active:scale-95"
        >
          <ArrowLeft size={18} />
        </button>

        <div className="min-w-0 flex-1 text-center">
          <h1 className="gs-title text-[26px] leading-none text-foreground">
            Guest List
          </h1>
          <p className="mt-1 truncate text-[12px] font-medium text-muted-foreground">
            {workshop.title}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setWalkInOpen(true)}
          aria-label="Add walk-in guest"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-full bg-brand px-3.5 text-[13px] font-bold text-brand-foreground shadow-2xs transition hover:brightness-[0.97] active:scale-95"
        >
          <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
          <span>Add</span>
        </button>
      </header>

      {/* Scrollable body */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-8 pt-1">
        {/* Load error banner */}
        {loadError && (
          <div
            role="alert"
            className="flex items-start justify-between gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-[12px] font-semibold text-destructive"
          >
            <div className="flex items-start gap-2">
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadLiveGuestList()}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-destructive/10 px-2.5 py-1 text-[11px] font-bold text-destructive hover:bg-destructive/15"
            >
              <RefreshCw size={11} />
              Retry
            </button>
          </div>
        )}

        {/* Overdue Transfer Slip alert banner */}
        {summaryStats.overdueCount > 0 && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-2xl border border-orange-300 bg-orange-50 px-3.5 py-3 text-[12px] text-orange-950"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle
                size={16}
                className="mt-0.5 shrink-0 text-orange-600"
                aria-hidden="true"
              />
              <div>
                <p className="font-bold">
                  {summaryStats.overdueCount} overdue Transfer{' '}
                  {summaryStats.overdueCount === 1 ? 'Slip' : 'Slips'} (&gt;12h)
                </p>
                <p className="mt-0.5 text-[11px] text-orange-900/80">
                  Seats stay held until you approve or reject. Review now to
                  keep guests updated.
                </p>
              </div>
            </div>
            {statusFilter !== 'pending' && (
              <button
                type="button"
                onClick={() => setStatusFilter('pending')}
                className="shrink-0 rounded-full bg-ink px-3 py-1.5 text-[11px] font-bold text-ink-foreground transition hover:opacity-90 active:scale-95"
              >
                Review
              </button>
            )}
          </div>
        )}

        {/* Refund Pending alert banner */}
        {summaryStats.refundPendingCount > 0 && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-[12px] text-amber-950"
          >
            <div className="flex items-start gap-2">
              <RefreshCw
                size={15}
                className="mt-0.5 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <div>
                <p className="font-bold">
                  {summaryStats.refundPendingCount} PromptPay{' '}
                  {summaryStats.refundPendingCount === 1
                    ? 'refund pending'
                    : 'refunds pending'}
                </p>
                <p className="mt-0.5 text-[11px] text-amber-900/80">
                  Transfer funds to the Guest&apos;s PromptPay contact, then tap
                  Mark Refunded.
                </p>
              </div>
            </div>
            {statusFilter !== 'refund_pending' && (
              <button
                type="button"
                onClick={() => setStatusFilter('refund_pending')}
                className="shrink-0 rounded-full bg-ink px-3 py-1.5 text-[11px] font-bold text-ink-foreground transition hover:opacity-90 active:scale-95"
              >
                View
              </button>
            )}
          </div>
        )}

        {/* Workshop & Guest Summary Card */}
        <section
          aria-label="Workshop guest summary"
          className="rounded-3xl border border-border bg-card p-4 shadow-2xs"
        >
          <div className="flex items-center gap-3">
            {workshop.images[0]?.url ? (
              <img
                src={workshop.images[0].url}
                alt={workshop.title}
                className="h-12 w-12 shrink-0 rounded-2xl object-cover"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
                <Users size={18} />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="truncate text-[15px] font-bold text-foreground">
                  {workshop.title}
                </h2>
                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    isPaused
                      ? 'bg-secondary text-muted-foreground'
                      : 'bg-brand/20 text-brand-foreground'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isPaused ? 'bg-muted-foreground' : 'bg-brand-foreground'
                    }`}
                    aria-hidden="true"
                  />
                  {isPaused ? 'Paused' : 'Published'}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
                {workshop.neighborhood} · {formatPrice(workshop.price)} / adult
                {selectedDate !== 'all'
                  ? ` · ${formatDateShort(selectedDate)}`
                  : ''}
              </p>
            </div>
          </div>

          {/* 3 mini stat tiles */}
          <div className="mt-3.5 grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-secondary px-3 py-2.5">
              <p className="text-[11px] font-semibold text-muted-foreground">
                Booked Seats
              </p>
              <p className="mt-1 flex items-baseline gap-1 text-[18px] font-bold tabular-nums leading-none text-foreground">
                <span>{summaryStats.bookedSeats}</span>
                <span className="text-[11px] font-semibold text-muted-foreground">
                  / {summaryStats.capacityForScope}
                </span>
              </p>
            </div>

            <div className="rounded-2xl bg-secondary px-3 py-2.5">
              <p className="text-[11px] font-semibold text-muted-foreground">
                Checked In
              </p>
              <p className="mt-1 text-[18px] font-bold tabular-nums leading-none text-foreground">
                {summaryStats.checkedInBookings}
              </p>
            </div>

            <div className="rounded-2xl bg-secondary px-3 py-2.5">
              <p className="text-[11px] font-semibold text-muted-foreground">
                Revenue
              </p>
              <p className="mt-1 truncate text-[17px] font-bold tabular-nums leading-none text-foreground">
                {formatPrice(summaryStats.revenue)}
              </p>
            </div>
          </div>
        </section>

        {/* Session Date Filter Strip */}
        <section aria-label="Filter by session date">
          <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 py-0.5">
            <button
              type="button"
              onClick={() => setSelectedDate('all')}
              aria-pressed={selectedDate === 'all'}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12px] font-bold transition active:scale-95 ${
                selectedDate === 'all'
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                  : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
              }`}
            >
              <span>All dates</span>
              <span
                className={`inline-flex min-w-[1.15rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                  selectedDate === 'all'
                    ? 'bg-brand text-brand-foreground'
                    : 'bg-secondary text-foreground'
                }`}
              >
                {allBookings.length}
              </span>
            </button>

            {sessionDates.map((dateIso) => {
              const active = selectedDate === dateIso;
              const count = bookingCountByDate[dateIso] ?? 0;
              return (
                <button
                  key={dateIso}
                  type="button"
                  onClick={() => setSelectedDate(dateIso)}
                  aria-pressed={active}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12px] font-bold transition active:scale-95 ${
                    active
                      ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                      : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
                  }`}
                >
                  <span>{formatDateShort(dateIso)}</span>
                  <span
                    className={`inline-flex min-w-[1.15rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                      active
                        ? 'bg-brand text-brand-foreground'
                        : 'bg-secondary text-muted-foreground'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Date Session Actions (Cancel Session / Cancelled Status) */}
          {isSupabaseConfigured &&
            selectedDate !== 'all' &&
            sessionsForSelectedDate.length > 0 && (
              <div className="mt-2.5 space-y-2">
                {sessionsForSelectedDate.map((sess) => {
                  const isCancelledSession = sess.status === 'cancelled';
                  return (
                    <div
                      key={sess.id}
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-[12px] ${
                        isCancelledSession
                          ? 'border-destructive/25 bg-destructive/5 text-destructive'
                          : 'border-border bg-card text-foreground'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 font-bold">
                          <Clock
                            size={12}
                            className="shrink-0 opacity-70"
                            aria-hidden="true"
                          />
                          <span>
                            {formatDateShort(sess.dateIso)} · {sess.startTime}
                          </span>
                          <span className="text-[11px] font-semibold text-muted-foreground">
                            ({sess.bookedSeats}/{sess.capacity} seats)
                          </span>
                        </div>
                        {isCancelledSession && (
                          <p className="mt-0.5 text-[11px] font-medium text-destructive/90">
                            Session cancelled
                            {sess.cancelReason ? ` · ${sess.cancelReason}` : ''}
                          </p>
                        )}
                      </div>

                      {!isCancelledSession ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSessionToCancel(sess);
                            setSessionCancelReason('');
                            setSessionCancelError(null);
                          }}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-destructive/30 bg-destructive/5 px-3 py-1.5 text-[11px] font-bold text-destructive transition hover:bg-destructive/10 active:scale-95"
                        >
                          <Ban size={12} aria-hidden="true" />
                          Cancel Session
                        </button>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-destructive/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-destructive">
                          Cancelled
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
        </section>

        {/* Search, Status Filter & CSV Export Controls */}
        <section aria-label="Search and filter guests" className="space-y-3">
          {/* Search input */}
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search guest name, code, contact…"
              aria-label="Search guest name, code, or contact"
              className="w-full rounded-full border border-border bg-white py-2.5 pl-10 pr-10 text-[13px] text-foreground placeholder:text-muted-foreground transition focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10 disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-border/70 text-foreground transition hover:bg-border"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Status filter pills (unified dark --ink active states) */}
          <div
            className="no-scrollbar -mx-5 flex gap-1.5 overflow-x-auto px-5"
            role="tablist"
            aria-label="Guest status filter"
          >
            {STATUS_FILTERS.map(({ id, label }) => {
              const active = statusFilter === id;
              const count = statusCounts[id];
              const showOverdueBadge =
                id === 'pending' && statusCounts.overduePending > 0;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-bold transition active:scale-95 ${
                    active
                      ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                      : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`inline-flex min-w-[1.1rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                      active
                        ? 'bg-brand text-brand-foreground'
                        : (id === 'pending' || id === 'refund_pending') &&
                            count > 0
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-secondary text-foreground'
                    }`}
                  >
                    {count}
                  </span>
                  {showOverdueBadge && (
                    <span
                      title={`${statusCounts.overduePending} overdue (>12h)`}
                      className="inline-flex items-center gap-0.5 rounded-full bg-orange-500 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white"
                    >
                      &gt;12h
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* CSV Actions bar */}
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-secondary/65 px-3.5 py-2">
            <span className="text-[12px] font-semibold text-muted-foreground">
              {filteredBookings.length}{' '}
              {filteredBookings.length === 1 ? 'guest' : 'guests'}
              {allBookings.length !== filteredBookings.length
                ? ` of ${allBookings.length}`
                : ''}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleCopyCsv()}
                aria-disabled={!hasFilteredGuests}
                className={`inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-[12px] font-bold transition active:scale-95 ${
                  hasFilteredGuests
                    ? 'text-foreground hover:bg-secondary'
                    : 'text-muted-foreground opacity-60'
                }`}
              >
                <Copy size={12} aria-hidden="true" />
                <span>Copy CSV</span>
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                aria-disabled={!hasFilteredGuests}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-bold transition active:scale-95 ${
                  hasFilteredGuests
                    ? 'bg-ink text-ink-foreground hover:opacity-90'
                    : 'border border-border bg-card text-muted-foreground opacity-60'
                }`}
              >
                <Download size={12} aria-hidden="true" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>
        </section>

        {/* Guest List or Empty States */}
        <section aria-label="Guest list">
          {allBookings.length === 0 ? (
            <div className="rounded-3xl border border-border bg-secondary/45 px-6 py-10 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-background text-foreground shadow-2xs">
                <Users size={22} />
              </div>
              <h2 className="gs-title mt-4 text-[28px] text-foreground">
                No guests yet
              </h2>
              <p className="mx-auto mt-2 max-w-[280px] text-[13px] leading-relaxed text-muted-foreground">
                Guests who book on Discover will appear here automatically, or
                add a walk-in guest.
              </p>

              <div className="mt-6 flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={() => setWalkInOpen(true)}
                  className="gs-btn w-full max-w-[280px] bg-brand px-6 text-brand-foreground shadow-sm hover:brightness-[0.98]"
                >
                  ADD WALK-IN GUEST
                </button>
                <Link
                  to={`/listings/${workshop.slug}`}
                  state={createActivityNavState('/host')}
                  className="inline-flex items-center gap-1.5 py-1 text-[13px] font-bold text-foreground underline underline-offset-4 transition hover:opacity-75"
                >
                  <span>View on Discover</span>
                  <ExternalLink size={13} aria-hidden="true" />
                </Link>
              </div>
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="rounded-3xl border border-border bg-secondary/45 px-6 py-9 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-background text-foreground shadow-2xs">
                <SearchX size={20} />
              </div>
              <h2 className="gs-title mt-4 text-[25px] text-foreground">
                No matching guests
              </h2>
              <p className="mx-auto mt-1.5 max-w-[260px] text-[13px] text-muted-foreground">
                Try switching the session date, status tab, or clearing your
                search.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-[13px] font-bold text-ink-foreground transition hover:opacity-90 active:scale-95"
              >
                <RotateCcw size={14} aria-hidden="true" />
                Reset filters
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBookings.map((booking) => (
                <GuestRowCard
                  key={booking.id}
                  booking={booking}
                  isBusy={busyBookingId === booking.id}
                  onCheckIn={(b) => void handleCheckIn(b)}
                  onApprove={(b) => void handleApproveBooking(b)}
                  onReject={(b, reason) => handleRejectBooking(b, reason)}
                  onMarkRefunded={(b) => void handleMarkRefunded(b)}
                  onViewSlip={(b) => void openSlipViewer(b)}
                  onRequestCancel={
                    isSupabaseConfigured ? undefined : setBookingToCancel
                  }
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Add Walk-in Guest Modal */}
      <AddWalkInModal
        open={walkInOpen}
        workshop={workshop}
        defaultDate={selectedDate !== 'all' ? selectedDate : undefined}
        onClose={() => setWalkInOpen(false)}
        onAdded={(info) => void handleWalkInAdded(info)}
      />

      {/* Private Signed-URL Transfer Slip Viewer Modal */}
      {slipBooking && (
        <div
          className="fixed inset-0 z-50 flex justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Inspect Transfer Slip"
        >
          <div className="relative flex h-full w-full max-w-md items-end justify-center p-3 sm:items-center">
            <button
              type="button"
              aria-label="Close Transfer Slip viewer"
              disabled={busyBookingId === slipBooking.id}
              onClick={() => setSlipBooking(null)}
              className="absolute inset-0 bg-ink/60 backdrop-blur-[2px]"
            />

            <div className="relative z-10 flex max-h-[92vh] w-full flex-col overflow-hidden rounded-[28px] bg-background shadow-2xl">
              {/* Modal header */}
              <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="gs-title text-[24px] leading-none text-foreground">
                      Transfer Slip
                    </h2>
                    {slipBooking.isOverdueSlip && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-extrabold text-orange-900">
                        <AlertTriangle size={10} />
                        Overdue (&gt;12h)
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-[12px] font-semibold text-muted-foreground">
                    {slipBooking.guestName} ·{' '}
                    <span className="font-mono text-foreground">
                      {slipBooking.ticketCode}
                    </span>{' '}
                    · {formatPrice(slipBooking.totalPrice)}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busyBookingId === slipBooking.id}
                  onClick={() => setSlipBooking(null)}
                  aria-label="Close"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground transition hover:bg-border/70"
                >
                  <X size={17} />
                </button>
              </div>

              {/* Slip image area */}
              <div className="flex-1 overflow-y-auto px-5 py-4">
                <div className="flex min-h-[260px] items-center justify-center overflow-hidden rounded-2xl border border-border bg-secondary/45 p-2">
                  {slipLoading ? (
                    <div className="flex flex-col items-center gap-2 py-12 text-center">
                      <Loader2
                        size={24}
                        className="animate-spin text-muted-foreground"
                      />
                      <p className="text-[12px] font-semibold text-muted-foreground">
                        Loading private Transfer Slip…
                      </p>
                    </div>
                  ) : slipError ? (
                    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                      <AlertCircle size={22} className="text-destructive" />
                      <p className="text-[13px] font-semibold text-foreground">
                        Could not load Transfer Slip
                      </p>
                      <p className="text-[12px] text-muted-foreground">
                        {slipError}
                      </p>
                      <button
                        type="button"
                        onClick={() => void openSlipViewer(slipBooking)}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[12px] font-bold text-ink-foreground"
                      >
                        <RefreshCw size={12} />
                        Retry
                      </button>
                    </div>
                  ) : slipSignedUrl ? (
                    <img
                      src={slipSignedUrl}
                      alt={`Transfer slip from ${slipBooking.guestName}`}
                      className="max-h-[52vh] w-auto rounded-xl object-contain"
                    />
                  ) : null}
                </div>

                <div className="mt-3 rounded-2xl bg-secondary/70 px-3.5 py-2.5 text-[12px] text-muted-foreground">
                  Match the amount (
                  <strong className="text-foreground">
                    {formatPrice(slipBooking.totalPrice)}
                  </strong>
                  ) and timestamp against your bank app before approving.
                </div>

                {slipRejectOpen && (
                  <div className="mt-3 rounded-2xl border border-destructive/25 bg-destructive/5 p-3">
                    <label
                      htmlFor="slip-modal-reject-reason"
                      className="block text-[12px] font-bold text-foreground"
                    >
                      Rejection reason <span className="text-destructive">*</span>
                    </label>
                    <textarea
                      id="slip-modal-reject-reason"
                      rows={2}
                      value={slipRejectReason}
                      disabled={busyBookingId === slipBooking.id}
                      onChange={(e) => {
                        setSlipRejectReason(e.target.value);
                        if (slipRejectError) setSlipRejectError(null);
                      }}
                      placeholder="e.g. Transfer amount did not match booking total"
                      className="mt-1.5 w-full resize-none rounded-xl border border-border bg-white px-3 py-2 text-[13px] text-foreground placeholder:text-muted-foreground focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
                    />
                    {slipRejectError && (
                      <p className="mt-1 text-[11px] font-semibold text-destructive">
                        {slipRejectError}
                      </p>
                    )}
                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyBookingId === slipBooking.id}
                        onClick={() => void handleSlipModalReject()}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-destructive px-3.5 py-2 text-[12px] font-bold text-white hover:brightness-95 disabled:opacity-50"
                      >
                        {busyBookingId === slipBooking.id && (
                          <Loader2 size={13} className="animate-spin" />
                        )}
                        Confirm Reject
                      </button>
                      <button
                        type="button"
                        disabled={busyBookingId === slipBooking.id}
                        onClick={() => {
                          setSlipRejectOpen(false);
                          setSlipRejectError(null);
                        }}
                        className="rounded-xl border border-border bg-white px-3 py-2 text-[12px] font-semibold text-foreground"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Approve / Reject footer */}
              {slipBooking.dbStatus === 'pending_verification' && (
                <div className="flex shrink-0 items-center gap-2 border-t border-border bg-background px-5 py-3.5">
                  <button
                    type="button"
                    disabled={busyBookingId === slipBooking.id}
                    onClick={() => void handleApproveBooking(slipBooking)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-brand px-4 py-3 text-[13px] font-extrabold text-brand-foreground shadow-2xs transition hover:brightness-[0.97] active:scale-[0.98] disabled:opacity-50"
                  >
                    {busyBookingId === slipBooking.id ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Check size={15} strokeWidth={2.75} />
                    )}
                    Approve Slip
                  </button>
                  <button
                    type="button"
                    disabled={busyBookingId === slipBooking.id}
                    onClick={() => setSlipRejectOpen((prev) => !prev)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-border bg-background px-4 py-3 text-[13px] font-bold text-foreground transition hover:border-destructive/40 hover:bg-destructive/5 hover:text-destructive disabled:opacity-50"
                  >
                    <XCircle size={15} />
                    Reject
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Host Cancel Session Confirmation Modal */}
      {sessionToCancel && (
        <div
          className="fixed inset-0 z-50 flex justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Cancel session confirmation"
        >
          <div className="relative flex h-full w-full max-w-md items-end justify-center p-4 sm:items-center">
            <button
              type="button"
              aria-label="Close modal"
              disabled={cancellingSession}
              onClick={() => {
                setSessionToCancel(null);
                setSessionCancelError(null);
              }}
              className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]"
            />

            <div className="relative z-10 w-full rounded-[28px] bg-background p-6 shadow-2xl">
              <button
                type="button"
                disabled={cancellingSession}
                onClick={() => {
                  setSessionToCancel(null);
                  setSessionCancelError(null);
                }}
                aria-label="Close"
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-foreground transition hover:bg-border/70 active:scale-95 disabled:opacity-50"
              >
                <X size={17} />
              </button>

              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
                <AlertTriangle size={22} />
              </div>

              <h2 className="gs-title mt-4 text-[28px] text-foreground">
                Cancel this session?
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
                <span className="font-semibold text-foreground">
                  {formatDateShort(sessionToCancel.dateIso)} at{' '}
                  {sessionToCancel.startTime}
                </span>{' '}
                will be closed to new bookings.
                {sessionToCancelAffectedCount > 0 ? (
                  <>
                    {' '}
                    All{' '}
                    <span className="font-semibold text-foreground">
                      {sessionToCancelAffectedCount} affected{' '}
                      {sessionToCancelAffectedCount === 1
                        ? 'booking'
                        : 'bookings'}
                    </span>{' '}
                    (including non-refundable bookings) will be cancelled and
                    moved to Refund Pending for paid guests.
                  </>
                ) : (
                  ' No active guest bookings will be affected.'
                )}
              </p>

              <div className="mt-4">
                <label
                  htmlFor="host-session-cancel-reason"
                  className="block text-[12px] font-bold text-foreground"
                >
                  Cancellation Reason <span className="text-destructive">*</span>
                </label>

                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {QUICK_SESSION_CANCEL_REASONS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={cancellingSession}
                      onClick={() => {
                        setSessionCancelReason(preset);
                        setSessionCancelError(null);
                      }}
                      className="rounded-full border border-border bg-white px-2.5 py-1 text-[11px] font-semibold text-foreground transition hover:border-[var(--ink)]/50"
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <textarea
                  id="host-session-cancel-reason"
                  rows={3}
                  value={sessionCancelReason}
                  disabled={cancellingSession}
                  onChange={(e) => {
                    setSessionCancelReason(e.target.value);
                    if (sessionCancelError) setSessionCancelError(null);
                  }}
                  placeholder="Share why this session is being cancelled — guests will receive this reason by email."
                  className="mt-2 w-full resize-none rounded-2xl border border-border bg-white px-3.5 py-2.5 text-[13px] text-foreground placeholder:text-muted-foreground focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10 disabled:cursor-not-allowed disabled:bg-secondary"
                />

                {sessionCancelError && (
                  <p
                    role="alert"
                    className="mt-1.5 text-[12px] font-semibold text-destructive"
                  >
                    {sessionCancelError}
                  </p>
                )}
              </div>

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={cancellingSession}
                  onClick={() => void handleConfirmCancelSession()}
                  className="gs-btn w-full gap-2 bg-destructive text-white hover:brightness-95 disabled:opacity-60"
                >
                  {cancellingSession && (
                    <Loader2
                      size={15}
                      className="animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  {cancellingSession
                    ? 'CANCELLING SESSION…'
                    : 'CONFIRM CANCEL SESSION'}
                </button>
                <button
                  type="button"
                  disabled={cancellingSession}
                  onClick={() => {
                    setSessionToCancel(null);
                    setSessionCancelError(null);
                  }}
                  className="gs-btn w-full border border-border bg-background text-foreground hover:bg-secondary disabled:opacity-60"
                >
                  KEEP SESSION
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Local-preview Host Cancel / Refund Confirmation Modal */}
      {bookingToCancel && (
        <div
          className="fixed inset-0 z-50 flex justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Cancel and refund guest booking"
        >
          <div className="relative flex h-full w-full max-w-md items-end justify-center p-4 sm:items-center">
            <button
              type="button"
              aria-label="Close modal"
              onClick={() => setBookingToCancel(null)}
              className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]"
            />

            <div className="relative z-10 w-full rounded-[28px] bg-background p-6 shadow-2xl">
              <button
                type="button"
                onClick={() => setBookingToCancel(null)}
                aria-label="Close"
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-foreground transition hover:bg-border/70 active:scale-95"
              >
                <X size={17} />
              </button>

              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
                <AlertTriangle size={22} />
              </div>

              <h2 className="gs-title mt-4 text-[28px] text-foreground">
                Cancel &amp; refund guest?
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
                Booking{' '}
                <span className="font-mono font-semibold text-foreground">
                  {bookingToCancel.ticketCode}
                </span>{' '}
                for{' '}
                <span className="font-semibold text-foreground">
                  {bookingToCancel.guestName?.trim() || 'Guest'}
                </span>{' '}
                on {formatDateShort(bookingToCancel.date)} at{' '}
                {bookingToCancel.time} will be marked cancelled.
              </p>

              <div className="mt-4 rounded-2xl bg-secondary px-4 py-3 text-[13px] text-foreground/85">
                Full refund of{' '}
                <span className="font-bold">
                  {formatPrice(bookingToCancel.totalPrice)}
                </span>{' '}
                will be recorded and their seats released.
              </div>

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => handleConfirmCancel(bookingToCancel)}
                  className="gs-btn w-full bg-destructive text-white hover:brightness-95"
                >
                  YES, CANCEL &amp; REFUND
                </button>
                <button
                  type="button"
                  onClick={() => setBookingToCancel(null)}
                  className="gs-btn w-full border border-border bg-background text-foreground hover:bg-secondary"
                >
                  KEEP BOOKING
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
