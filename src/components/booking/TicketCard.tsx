import { useMemo } from 'react';
import { Calendar, CheckCircle2, Clock, MapPin, Users, XCircle } from 'lucide-react';
import type { Booking } from '../../types';
import { formatDateShort, formatPrice } from '../../data/activities';
import { getActivityCategoryLabel } from '../CategoryIcon';
import { formatPaymentMethodLabel } from '../../utils/payment';

interface TicketCardProps {
  booking: Booking;
}

/**
 * Generates a deterministic 21x21 QR-like SVG matrix from a ticket code string
 * with authentic corner finder patterns so every ticket looks crisp and unique.
 */
function buildQrMatrix(seedStr: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );
  const reserved: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const drawFinder = (startR: number, startC: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = startR + r;
        const cc = startC + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        reserved[rr][cc] = true;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          grid[rr][cc] = false;
        } else if (
          r === 0 ||
          r === 6 ||
          c === 0 ||
          c === 6 ||
          (r >= 2 && r <= 4 && c >= 2 && c <= 4)
        ) {
          grid[rr][cc] = true;
        } else {
          grid[rr][cc] = false;
        }
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    reserved[i][6] = true;
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  // Deterministic PRNG seeded by ticketCode
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const nextBit = () => {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    return ((hash >>> 0) % 100) < 48;
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!reserved[r][c]) {
        grid[r][c] = nextBit();
      }
    }
  }

  return grid;
}

export function formatParticipantsSummary(adults: number, youths: number): string {
  const parts: string[] = [];
  if (adults > 0) {
    parts.push(`${adults} ${adults === 1 ? 'Adult' : 'Adults'}`);
  }
  if (youths > 0) {
    parts.push(`${youths} ${youths === 1 ? 'Youth' : 'Youths'}`);
  }
  return parts.join(', ') || '1 Adult';
}

export function TicketCard({ booking }: TicketCardProps) {
  const qrMatrix = useMemo(
    () => buildQrMatrix(`${booking.ticketCode}:${booking.id}`),
    [booking.ticketCode, booking.id]
  );

  const statusMeta =
    booking.status === 'completed'
      ? {
          label: 'Checked In',
          pillClass: 'bg-ink text-brand',
          icon: CheckCircle2,
        }
      : booking.status === 'cancelled'
        ? {
            label: 'Cancelled',
            pillClass: 'bg-destructive text-white',
            icon: XCircle,
          }
        : {
            label: 'Confirmed · Upcoming',
            pillClass: 'bg-ink text-ink-foreground',
            icon: CheckCircle2,
          };

  const StatusIcon = statusMeta.icon;

  return (
    <div className="drop-shadow-[0_18px_36px_rgba(15,23,42,0.12)]">
      <div
        className="gs-ticket gs-ticket-bg overflow-hidden rounded-[28px] border border-ink/10 text-ink"
        style={{ ['--ticket-notch-y' as string]: '73%' }}
      >
        {/* Top body (~73% height) */}
        <div className="px-5 pb-6 pt-5">
          {/* Status pill & mini brand */}
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold tracking-wide ${statusMeta.pillClass}`}
            >
              <StatusIcon size={13} aria-hidden="true" />
              {statusMeta.label}
            </span>

            <span
              className="select-none text-[18px] font-bold leading-none text-ink/85"
              style={{ fontFamily: 'var(--font-logo)' }}
            >
              Goooodstuff
            </span>
          </div>

          {/* Activity header */}
          <div className="mt-4 flex items-center gap-3.5">
            <img
              src={booking.activityImage}
              alt={booking.activityTitle}
              className="h-16 w-16 shrink-0 rounded-2xl object-cover ring-2 ring-white/75"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink/65">
                {getActivityCategoryLabel(booking)} · {booking.neighborhood}
              </p>
              <h2 className="gs-title mt-0.5 text-[25px] leading-[1.05] text-ink">
                {booking.activityTitle}
              </h2>
              <p className="mt-0.5 truncate text-xs font-medium text-ink/70">
                Hosted by {booking.hostName}
              </p>
            </div>
          </div>

          {/* Structured pass details */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 rounded-2xl bg-white/70 p-3.5 backdrop-blur-sm">
            <div>
              <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-ink/55">
                <Calendar size={11} aria-hidden="true" />
                Date
              </p>
              <p className="mt-1 text-[14px] font-bold text-ink">
                {formatDateShort(booking.date)}
              </p>
            </div>

            <div>
              <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-ink/55">
                <Clock size={11} aria-hidden="true" />
                Time
              </p>
              <p className="mt-1 text-[14px] font-bold text-ink">
                {booking.time}{' '}
                <span className="text-xs font-medium text-ink/60">
                  ({booking.durationLabel})
                </span>
              </p>
            </div>

            <div className="col-span-2 border-t border-ink/10 pt-2.5">
              <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-ink/55">
                <MapPin size={11} aria-hidden="true" />
                Meet at
              </p>
              <p className="mt-1 text-[13px] font-semibold text-ink">
                {booking.meetingPoint} · {booking.neighborhood}
              </p>
            </div>

            <div className="border-t border-ink/10 pt-2.5">
              <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-ink/55">
                <Users size={11} aria-hidden="true" />
                Guests
              </p>
              <p className="mt-1 text-[13px] font-bold text-ink">
                {formatParticipantsSummary(booking.adults, booking.youths)}
              </p>
            </div>

            <div className="border-t border-ink/10 pt-2.5 text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-ink/55">
                Total paid
              </p>
              <p className="mt-1 text-[15px] font-bold text-ink">
                {formatPrice(booking.totalPrice)}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-ink/65">
                {formatPaymentMethodLabel(
                  booking.paymentMethod,
                  booking.cardLast4
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Perforated tear line aligned with radial side notches */}
        <div className="relative px-5">
          <div className="border-t-2 border-dashed border-ink/20" />
        </div>

        {/* Bottom QR stub (~27% height) */}
        <div className="flex items-center gap-4 px-5 py-5">
          <div className="shrink-0 rounded-2xl border border-ink/10 bg-white p-2 shadow-xs">
            <svg
              width="76"
              height="76"
              viewBox="0 0 21 21"
              shapeRendering="crispEdges"
              role="img"
              aria-label={`QR code for ticket ${booking.ticketCode}`}
            >
              <rect width="21" height="21" fill="#ffffff" />
              {qrMatrix.map((row, r) =>
                row.map((filled, c) =>
                  filled ? (
                    <rect
                      key={`${r}-${c}`}
                      x={c}
                      y={r}
                      width="1"
                      height="1"
                      fill="#121318"
                    />
                  ) : null
                )
              )}
            </svg>
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/55">
              Ticket Code
            </p>
            <p className="mt-0.5 font-mono text-[22px] font-bold tracking-wider text-ink">
              {booking.ticketCode}
            </p>
            <p className="mt-1 text-[12px] leading-snug text-ink/70">
              Show this pass at the meeting point
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
