import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Ticket, XCircle } from 'lucide-react';
import { useAppStore } from '../store/AppStoreContext';
import { TicketCard } from '../components/booking/TicketCard';
import { CancelBookingModal } from '../components/booking/CancelBookingModal';

export default function TicketConfirmationPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getBookingById, checkInBooking, cancelBooking, showToast } =
    useAppStore();

  const [cancelModalOpen, setCancelModalOpen] = useState(false);

  const booking = getBookingById(id);

  if (!booking) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary text-foreground">
          <Ticket size={26} />
        </div>
        <h1 className="gs-title mt-5 text-3xl text-foreground">
          Ticket not found
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          We couldn&apos;t locate this pass on this device. Check your bookings
          or discover something new.
        </p>
        <div className="mt-6 flex w-full max-w-[260px] flex-col gap-2.5">
          <Link
            to="/bookings"
            className="gs-btn w-full bg-ink px-6 text-ink-foreground"
          >
            VIEW MY BOOKINGS
          </Link>
          <Link
            to="/discover"
            className="gs-btn w-full border border-border bg-background px-6 text-foreground"
          >
            BACK TO DISCOVER
          </Link>
        </div>
      </div>
    );
  }

  const handleCheckIn = () => {
    checkInBooking(booking.id);
    showToast('Checked in! Enjoy the experience.');
  };

  const handleConfirmCancel = (bookingId: string) => {
    cancelBooking(bookingId);
    setCancelModalOpen(false);
    showToast('Booking cancelled');
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-secondary/40">
      {/* Header */}
      <header className="relative flex shrink-0 items-center justify-center px-5 pb-3 pt-5">
        <button
          type="button"
          onClick={() => navigate('/bookings', { replace: true })}
          aria-label="Go to My Bookings"
          className="absolute left-5 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:bg-secondary active:scale-95"
        >
          <ArrowLeft size={18} />
        </button>
        <div className="text-center">
          <h1 className="gs-title text-[26px] text-foreground">
            {booking.status === 'cancelled'
              ? 'Cancelled Pass'
              : booking.status === 'completed'
                ? 'Checked-In Pass'
                : "You're going!"}
          </h1>
        </div>
      </header>

      {/* Scrollable ticket + actions */}
      <div className="flex-1 overflow-y-auto px-5 pb-8 pt-2">
        <TicketCard booking={booking} />

        {/* Primary navigation buttons */}
        <div className="mt-6 space-y-2.5">
          <Link
            to="/bookings"
            className="gs-btn w-full bg-ink px-6 text-ink-foreground shadow-sm hover:opacity-95"
          >
            VIEW MY BOOKINGS
          </Link>
          <Link
            to="/discover"
            className="gs-btn w-full border border-border bg-card px-6 text-foreground hover:bg-secondary"
          >
            BACK TO DISCOVER
          </Link>
        </div>

        {/* Demo actions for upcoming bookings */}
        {booking.status === 'upcoming' && (
          <div className="mt-5 flex items-center justify-center gap-3 border-t border-border/80 pt-5">
            <button
              type="button"
              onClick={handleCheckIn}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-bold text-foreground transition hover:bg-secondary active:scale-95"
            >
              <CheckCircle2
                size={14}
                className="text-[#22c55e]"
                aria-hidden="true"
              />
              Mark Checked In
            </button>

            <button
              type="button"
              onClick={() => setCancelModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-destructive/25 bg-card px-4 py-2 text-xs font-bold text-destructive transition hover:bg-destructive/5 active:scale-95"
            >
              <XCircle size={14} aria-hidden="true" />
              Cancel Booking
            </button>
          </div>
        )}
      </div>

      <CancelBookingModal
        booking={cancelModalOpen ? booking : null}
        onClose={() => setCancelModalOpen(false)}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}
