import {
  Calendar,
  CheckCircle2,
  Clock,
  Mail,
  MessageSquareText,
  Phone,
  Ticket,
  Users,
  XCircle,
} from 'lucide-react';
import type { Booking } from '../../types';
import { formatDateShort, formatPrice } from '../../data/activities';

interface GuestRowCardProps {
  booking: Booking;
  onCheckIn: (booking: Booking) => void;
  onRequestCancel: (booking: Booking) => void;
}

function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'G';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function formatPartySummary(adults: number, youths: number): string {
  const parts: string[] = [];
  if (adults > 0) {
    parts.push(`${adults} ${adults === 1 ? 'Adult' : 'Adults'}`);
  }
  if (youths > 0) {
    parts.push(`${youths} ${youths === 1 ? 'Youth' : 'Youths'}`);
  }
  return parts.length > 0 ? parts.join(', ') : '1 Guest';
}

function formatCheckedInTime(iso?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function GuestRowCard({
  booking,
  onCheckIn,
  onRequestCancel,
}: GuestRowCardProps) {
  const guestName = booking.guestName?.trim() || 'Guest';
  const initials = getInitials(guestName);
  const contact =
    booking.guestContact?.trim() ||
    booking.guestEmail?.trim() ||
    booking.guestPhone?.trim() ||
    '';
  const note = booking.guestNote?.trim() || booking.notes?.trim() || '';
  const isEmail = contact.includes('@');
  const checkedInTime = formatCheckedInTime(booking.checkedInAt);
  const partySummary = formatPartySummary(booking.adults, booking.youths);

  const isUpcoming = booking.status === 'upcoming';
  const isCompleted = booking.status === 'completed';
  const isCancelled = booking.status === 'cancelled';

  return (
    <article
      className={`rounded-3xl border bg-card p-4 transition ${
        isCancelled
          ? 'border-border/70 bg-secondary/35 opacity-85'
          : 'border-border shadow-2xs'
      }`}
    >
      {/* Top row: avatar + guest identity + status pill */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            aria-hidden="true"
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[13px] font-bold tracking-tight ${
              isCompleted
                ? 'bg-brand/25 text-brand-foreground'
                : isCancelled
                  ? 'bg-secondary text-muted-foreground'
                  : 'bg-ink text-ink-foreground'
            }`}
          >
            {initials}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3
                className={`truncate text-[15px] font-bold leading-snug ${
                  isCancelled ? 'text-muted-foreground line-through' : 'text-foreground'
                }`}
              >
                {guestName}
              </h3>
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  booking.isWalkIn
                    ? 'bg-ink/8 text-foreground'
                    : 'bg-secondary text-muted-foreground'
                }`}
              >
                {booking.isWalkIn ? 'Walk-in' : 'Online'}
              </span>
            </div>

            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Ticket size={11} className="shrink-0" aria-hidden="true" />
              <span className="font-mono font-semibold text-foreground/80">
                {booking.ticketCode}
              </span>
            </div>
          </div>
        </div>

        {/* Status pill */}
        {isUpcoming && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
            Upcoming
          </span>
        )}
        {isCompleted && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand/25 px-2.5 py-1 text-[11px] font-bold text-brand-foreground">
            <CheckCircle2 size={12} aria-hidden="true" />
            Checked In
          </span>
        )}
        {isCancelled && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-destructive/10 px-2.5 py-1 text-[11px] font-bold text-destructive">
            <XCircle size={12} aria-hidden="true" />
            Cancelled
          </span>
        )}
      </div>

      {/* Session details + price row */}
      <div className="mt-3.5 flex items-center justify-between gap-2.5 rounded-2xl bg-secondary/75 px-3.5 py-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-medium text-foreground/85">
          <span className="inline-flex items-center gap-1 font-semibold text-foreground">
            <Calendar size={12} className="shrink-0 text-muted-foreground" aria-hidden="true" />
            {formatDateShort(booking.date)}
          </span>
          <span className="text-muted-foreground" aria-hidden="true">
            ·
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock size={12} className="shrink-0 text-muted-foreground" aria-hidden="true" />
            {booking.time}
          </span>
          <span className="text-muted-foreground" aria-hidden="true">
            ·
          </span>
          <span className="inline-flex items-center gap-1">
            <Users size={12} className="shrink-0 text-muted-foreground" aria-hidden="true" />
            {partySummary}
          </span>
        </div>

        <span
          className={`shrink-0 text-[13px] font-bold tabular-nums ${
            isCancelled ? 'text-muted-foreground line-through' : 'text-foreground'
          }`}
        >
          {formatPrice(booking.totalPrice)}
        </span>
      </div>

      {/* Optional contact */}
      {contact && (
        <div className="mt-2.5 flex items-center gap-1.5 px-1 text-[12px] text-muted-foreground">
          {isEmail ? (
            <Mail size={12} className="shrink-0 text-foreground/60" aria-hidden="true" />
          ) : (
            <Phone size={12} className="shrink-0 text-foreground/60" aria-hidden="true" />
          )}
          <span className="truncate font-medium text-foreground/80">{contact}</span>
        </div>
      )}

      {/* Optional guest note */}
      {note && (
        <div className="mt-2.5 flex items-start gap-2 rounded-2xl border border-border/60 bg-secondary/50 px-3 py-2 text-[12px] leading-relaxed text-foreground/80">
          <MessageSquareText
            size={13}
            className="mt-0.5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="min-w-0 break-words">{note}</p>
        </div>
      )}

      {/* 1-tap Host Actions */}
      <div className="mt-3.5">
        {isUpcoming && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCheckIn(booking)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-brand px-3.5 py-2.5 text-[13px] font-bold text-brand-foreground shadow-2xs transition hover:brightness-[0.97] active:scale-[0.98]"
            >
              <CheckCircle2 size={15} aria-hidden="true" />
              Check In
            </button>
            <button
              type="button"
              onClick={() => onRequestCancel(booking)}
              className="inline-flex items-center justify-center rounded-2xl border border-border bg-background px-3.5 py-2.5 text-[13px] font-semibold text-muted-foreground transition hover:border-destructive/40 hover:bg-destructive/5 hover:text-destructive active:scale-[0.98]"
            >
              Cancel / Refund
            </button>
          </div>
        )}

        {isCompleted && (
          <div className="inline-flex w-full items-center justify-between rounded-2xl bg-brand/15 px-3.5 py-2 text-[12px] font-bold text-brand-foreground">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 size={14} aria-hidden="true" />
              Checked In
            </span>
            {checkedInTime && (
              <span className="font-mono text-[11px] font-semibold opacity-80">
                {checkedInTime}
              </span>
            )}
          </div>
        )}

        {isCancelled && (
          <div className="inline-flex w-full items-center gap-1.5 rounded-2xl bg-secondary px-3.5 py-2 text-[12px] font-semibold text-muted-foreground">
            <XCircle size={14} aria-hidden="true" />
            Cancelled / Refunded
          </div>
        )}
      </div>
    </article>
  );
}
