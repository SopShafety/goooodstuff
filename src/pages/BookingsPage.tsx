import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarCheck,
  CalendarX2,
  CheckCircle2,
  MapPin,
  Menu,
  RotateCcw,
  Ticket,
  XCircle,
} from 'lucide-react';
import { useAppStore } from '../store/AppStoreContext';
import { formatDateShort, formatPrice } from '../data/activities';
import { NavDrawer } from '../components/NavDrawer';
import { CategoryIcon, getActivityCategoryLabel } from '../components/CategoryIcon';
import { CancelBookingModal } from '../components/booking/CancelBookingModal';
import type { Booking, BookingStatus } from '../types';
import { createActivityNavState } from '../utils/navigation';
import { formatPaymentMethodLabel } from '../utils/payment';

const TABS: Array<{ id: BookingStatus; label: string }> = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

export default function BookingsPage() {
  const navigate = useNavigate();
  const { bookings, checkInBooking, cancelBooking, showToast } = useAppStore();

  const [activeTab, setActiveTab] = useState<BookingStatus>('upcoming');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState<Booking | null>(null);

  const counts = useMemo(() => {
    return {
      upcoming: bookings.filter((b) => b.status === 'upcoming').length,
      completed: bookings.filter((b) => b.status === 'completed').length,
      cancelled: bookings.filter((b) => b.status === 'cancelled').length,
    };
  }, [bookings]);

  const filteredBookings = useMemo(
    () => bookings.filter((b) => b.status === activeTab),
    [bookings, activeTab]
  );

  const handleCheckIn = (booking: Booking) => {
    checkInBooking(booking.id);
    showToast(`Checked in to ${booking.activityTitle}`);
  };

  const handleConfirmCancel = (bookingId: string) => {
    cancelBooking(bookingId);
    setBookingToCancel(null);
    showToast('Booking cancelled');
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      {/* Header */}
      <header className="relative flex shrink-0 items-center justify-between px-5 pb-3 pt-5">
        <button
          type="button"
          onClick={() => navigate('/discover')}
          aria-label="Back to Discover"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:bg-secondary active:scale-95"
        >
          <ArrowLeft size={18} />
        </button>

        <h1 className="gs-title text-[26px] text-foreground">My Bookings</h1>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open menu"
          className="flex h-10 w-10 items-center justify-center rounded-full text-foreground transition hover:bg-secondary active:scale-95"
        >
          <Menu size={21} />
        </button>
      </header>

      {/* 3-way segmented pill */}
      <div className="shrink-0 px-5 pb-3 pt-1">
        <div
          className="grid grid-cols-3 rounded-full border border-border bg-card p-1"
          role="tablist"
          aria-label="Booking status filter"
        >
          {TABS.map(({ id, label }) => {
            const active = activeTab === id;
            const count = counts[id];
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className={`flex items-center justify-center gap-1.5 rounded-full py-2.5 text-[13px] font-bold transition ${
                  active
                    ? 'bg-ink text-ink-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span>{label}</span>
                {count > 0 && (
                  <span
                    className={`inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                      active
                        ? 'bg-brand text-brand-foreground'
                        : 'bg-secondary text-foreground'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable list or empty state */}
      <div className="flex-1 overflow-y-auto px-5 pb-8 pt-2">
        {filteredBookings.length === 0 ? (
          <div className="flex h-full min-h-[400px] flex-col items-center justify-center px-4 text-center">
            {activeTab === 'upcoming' ? (
              <>
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary text-foreground">
                  <CalendarCheck size={24} />
                </div>
                <h2 className="gs-title mt-5 text-[28px] text-foreground">
                  No bookings yet
                </h2>
                <p className="mt-2 max-w-[260px] text-[14px] leading-relaxed text-muted-foreground">
                  Once you book an activity it will show up here with the date,
                  time and place.
                </p>
                <Link
                  to="/discover"
                  className="gs-btn mt-7 w-full max-w-[300px] bg-brand px-6 text-brand-foreground shadow-sm hover:brightness-[0.98]"
                >
                  EXPLORE ACTIVITIES
                </Link>
              </>
            ) : activeTab === 'completed' ? (
              <>
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary text-foreground">
                  <CheckCircle2 size={24} />
                </div>
                <h2 className="gs-title mt-5 text-[28px] text-foreground">
                  Nothing completed yet
                </h2>
                <p className="mt-2 max-w-[260px] text-[14px] leading-relaxed text-muted-foreground">
                  Activities you&apos;ve checked into will appear here.
                </p>
              </>
            ) : (
              <>
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary text-foreground">
                  <CalendarX2 size={24} />
                </div>
                <h2 className="gs-title mt-5 text-[28px] text-foreground">
                  No cancellations
                </h2>
                <p className="mt-2 max-w-[260px] text-[14px] leading-relaxed text-muted-foreground">
                  Cancelled bookings will appear here.
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredBookings.map((booking) => {
              const totalPeople = booking.adults + booking.youths;
              return (
                <article
                  key={booking.id}
                  className="rounded-3xl border border-border bg-card p-4 shadow-2xs"
                >
                  {/* Top row: thumbnail + title + metadata */}
                  <div className="flex items-start gap-3.5">
                    <Link
                      to={`/listings/${booking.activitySlug}`}
                      state={createActivityNavState('/bookings')}
                      className="shrink-0"
                    >
                      <img
                        src={booking.activityImage}
                        alt={booking.activityTitle}
                        className="h-16 w-16 rounded-2xl object-cover"
                      />
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-foreground">
                          <CategoryIcon category={booking.category} size={11} />
                          {getActivityCategoryLabel(booking)}
                        </span>
                        <span className="rounded-full bg-secondary px-2.5 py-0.5 font-mono text-[11px] font-bold text-foreground">
                          {booking.ticketCode}
                        </span>
                      </div>

                      <h2 className="gs-title mt-1.5 text-[22px] leading-[1.08] text-foreground">
                        {booking.activityTitle}
                      </h2>

                      <p className="mt-1 text-[13px] font-semibold text-foreground/85">
                        {formatDateShort(booking.date)} · {booking.time} ·{' '}
                        {totalPeople} {totalPeople === 1 ? 'person' : 'people'}
                      </p>
                    </div>
                  </div>

                  {/* Meet at + total paid */}
                  <div className="mt-3.5 flex items-center justify-between gap-3 rounded-2xl bg-secondary/75 px-3.5 py-2.5 text-[12px]">
                    <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                      <MapPin
                        size={13}
                        className="shrink-0 text-foreground/70"
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        Meet at{' '}
                        <strong className="font-semibold text-foreground">
                          {booking.meetingPoint}
                        </strong>
                      </span>
                    </span>
                    <div className="shrink-0 text-right">
                      <span className="block text-[13px] font-bold tabular-nums text-foreground">
                        {formatPrice(booking.totalPrice)}
                      </span>
                      <span className="block text-[10px] font-semibold text-muted-foreground">
                        {formatPaymentMethodLabel(
                          booking.paymentMethod,
                          booking.cardLast4
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Action row */}
                  {booking.status === 'upcoming' && (
                    <div className="mt-3.5 flex items-center gap-2">
                      <Link
                        to={`/booking/${booking.id}/ticket`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-ink px-3.5 py-2.5 text-[13px] font-bold text-ink-foreground transition hover:opacity-90 active:scale-[0.98]"
                      >
                        <Ticket size={14} aria-hidden="true" />
                        View Ticket
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleCheckIn(booking)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-brand/25 px-3.5 py-2.5 text-[13px] font-bold text-brand-foreground transition hover:bg-brand/35 active:scale-[0.98]"
                      >
                        <CheckCircle2 size={14} aria-hidden="true" />
                        Check In
                      </button>
                      <button
                        type="button"
                        onClick={() => setBookingToCancel(booking)}
                        aria-label={`Cancel ${booking.activityTitle}`}
                        className="inline-flex items-center justify-center rounded-2xl border border-border px-3 py-2.5 text-[13px] font-semibold text-muted-foreground transition hover:border-destructive/30 hover:bg-destructive/5 hover:text-destructive active:scale-[0.98]"
                      >
                        Cancel
                      </button>
                    </div>
                  )}

                  {booking.status === 'completed' && (
                    <div className="mt-3.5 flex items-center gap-2">
                      <Link
                        to={`/booking/${booking.id}/ticket`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-border bg-background px-3.5 py-2.5 text-[13px] font-bold text-foreground transition hover:bg-secondary active:scale-[0.98]"
                      >
                        <Ticket size={14} aria-hidden="true" />
                        View Ticket
                      </Link>
                      <Link
                        to={`/listings/${booking.activitySlug}/book`}
                        state={createActivityNavState('/bookings')}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-ink px-3.5 py-2.5 text-[13px] font-bold text-ink-foreground transition hover:opacity-90 active:scale-[0.98]"
                      >
                        <RotateCcw size={14} aria-hidden="true" />
                        Book Again
                      </Link>
                    </div>
                  )}

                  {booking.status === 'cancelled' && (
                    <div className="mt-3.5 flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-3 py-1.5 text-xs font-bold text-destructive">
                        <XCircle size={13} aria-hidden="true" />
                        Cancelled
                      </span>
                      <Link
                        to={`/listings/${booking.activitySlug}/book`}
                        state={createActivityNavState('/bookings')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-ink px-4 py-2 text-[13px] font-bold text-ink-foreground transition hover:opacity-90 active:scale-[0.98]"
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                        Book Again
                      </Link>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      <NavDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <CancelBookingModal
        booking={bookingToCancel}
        onClose={() => setBookingToCancel(null)}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}
