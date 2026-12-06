import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Copy,
  Download,
  ExternalLink,
  Plus,
  RotateCcw,
  Search,
  SearchX,
  Users,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import { formatDateShort, formatPrice } from '../../data/activities';
import { createActivityNavState } from '../../utils/navigation';
import type { Booking, BookingStatus } from '../../types';
import { GuestRowCard } from '../../components/host/GuestRowCard';
import { AddWalkInModal } from '../../components/host/AddWalkInModal';

type StatusFilter = 'all' | BookingStatus;

const STATUS_FILTERS: Array<{ id: StatusFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'completed', label: 'Checked In' },
  { id: 'cancelled', label: 'Cancelled' },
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

function escapeCsvField(value: string | number | undefined | null): string {
  const str = value === undefined || value === null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatStatusForCsv(status: BookingStatus): string {
  if (status === 'completed') return 'Checked In';
  if (status === 'cancelled') return 'Cancelled';
  return 'Upcoming';
}

function buildGuestListCsv(bookings: Booking[]): string {
  const rows = [
    CSV_HEADERS.map(escapeCsvField).join(','),
    ...bookings.map((b) => {
      const contact =
        b.guestContact?.trim() ||
        b.guestEmail?.trim() ||
        b.guestPhone?.trim() ||
        '';
      const note = b.guestNote?.trim() || b.notes?.trim() || '';
      const source = b.isWalkIn ? 'Walk-in' : 'Online';
      return [
        b.ticketCode,
        b.guestName?.trim() || 'Guest',
        contact,
        b.date,
        b.time,
        b.adults,
        b.youths,
        Math.round(b.totalPrice),
        formatStatusForCsv(b.status),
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
    checkInBooking,
    cancelBooking,
    showToast,
  } = useAppStore();

  const workshop = getActivity(slug);

  const [selectedDate, setSelectedDate] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState<Booking | null>(null);

  // Reset filters when switching workshops
  useEffect(() => {
    setSelectedDate('all');
    setStatusFilter('all');
    setSearchQuery('');
    setWalkInOpen(false);
    setBookingToCancel(null);
  }, [slug]);

  // Escape to close host cancel confirmation modal
  useEffect(() => {
    if (!bookingToCancel) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBookingToCancel(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [bookingToCancel]);

  const allBookings = useMemo(
    () => (workshop ? getBookingsForActivity(workshop.slug) : []),
    [workshop, getBookingsForActivity]
  );

  // Scheduled dates merged with any extra booking dates, sorted ascending
  const sessionDates = useMemo(() => {
    if (!workshop) return [];
    const dateSet = new Set<string>(Object.keys(workshop.slots));
    for (const b of allBookings) {
      if (b.date) dateSet.add(b.date);
    }
    return Array.from(dateSet).sort();
  }, [workshop, allBookings]);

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

  // Summary metrics scoped to active date filter (equals all workshop bookings on "All dates")
  const summaryStats = useMemo(() => {
    let bookedSeats = 0;
    let checkedInBookings = 0;
    let revenue = 0;

    for (const b of dateScopedBookings) {
      if (b.status !== 'cancelled') {
        bookedSeats += b.adults + b.youths;
        revenue += b.totalPrice;
      }
      if (b.status === 'completed') {
        checkedInBookings += 1;
      }
    }

    return { bookedSeats, checkedInBookings, revenue };
  }, [dateScopedBookings]);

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
    return {
      all: searchScopedBookings.length,
      upcoming: searchScopedBookings.filter((b) => b.status === 'upcoming').length,
      completed: searchScopedBookings.filter((b) => b.status === 'completed').length,
      cancelled: searchScopedBookings.filter((b) => b.status === 'cancelled').length,
    };
  }, [searchScopedBookings]);

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'all') return searchScopedBookings;
    return searchScopedBookings.filter((b) => b.status === statusFilter);
  }, [searchScopedBookings, statusFilter]);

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
          We couldn&apos;t find this workshop&apos;s guest list. It may have been
          removed.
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

  const handleCheckIn = (booking: Booking) => {
    checkInBooking(booking.id);
    showToast(`Checked in ${booking.guestName?.trim() || 'Guest'}`);
  };

  const handleConfirmCancel = (booking: Booking) => {
    cancelBooking(booking.id);
    setBookingToCancel(null);
    showToast(`Cancelled & refunded ${booking.guestName?.trim() || 'Guest'}`);
  };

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
    const csv = buildGuestListCsv(filteredBookings);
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

  const handleWalkInAdded = (created: Booking) => {
    if (selectedDate !== 'all' && created.date !== selectedDate) {
      setSelectedDate(created.date);
    }
    if (statusFilter !== 'all' && statusFilter !== created.status) {
      setStatusFilter('all');
    }
    if (searchQuery.trim()) {
      setSearchQuery('');
    }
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
                {selectedDate !== 'all' ? ` · ${formatDateShort(selectedDate)}` : ''}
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
                  / {workshop.maxGroupSize}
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

          {/* Status filter pills */}
          <div
            className="no-scrollbar -mx-5 flex gap-1.5 overflow-x-auto px-5"
            role="tablist"
            aria-label="Guest status filter"
          >
            {STATUS_FILTERS.map(({ id, label }) => {
              const active = statusFilter === id;
              const count = statusCounts[id];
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
                        : 'bg-secondary text-foreground'
                    }`}
                  >
                    {count}
                  </span>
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
                onClick={handleCopyCsv}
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
                  to={`/activity/${workshop.slug}`}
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
                  onCheckIn={handleCheckIn}
                  onRequestCancel={setBookingToCancel}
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
        onAdded={handleWalkInAdded}
      />

      {/* Host Cancel / Refund Confirmation Modal */}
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
