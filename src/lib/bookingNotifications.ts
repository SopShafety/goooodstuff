import type { SupabaseClient } from '@supabase/supabase-js';
import { createResendEmailTransport, type EmailTransport } from './emailTransport';

/**
 * Booking lifecycle notifications (T6 #44). In the app they go through the
 * `notify-booking-lifecycle` Edge Function, which resolves recipients server-side
 * (Guests can never see the Host's email address). Tests and tooling can inject a
 * transport-backed notifier instead.
 */
export type BookingLifecycleEvent =
  | 'slip_uploaded'
  | 'booking_approved'
  | 'booking_rejected'
  | 'guest_cancelled'
  | 'session_cancelled'
  | 'slip_overdue';

export interface NotifiableBooking {
  id: string;
  ticket_code: string;
  guest_name: string;
  adults: number;
  youths: number;
  total: number;
}

export type BookingNotifier = (
  event: BookingLifecycleEvent,
  booking: NotifiableBooking
) => Promise<void>;

export function createEdgeFunctionNotifier(client: SupabaseClient): BookingNotifier {
  return async (event, booking) => {
    const { data, error } = await client.functions.invoke(
      'notify-booking-lifecycle',
      { body: { event, bookingId: booking.id } }
    );
    if (error) {
      throw new Error(error.message);
    }
    if (data && typeof data === 'object' && (data as { ok?: boolean }).ok === false) {
      throw new Error((data as { error?: string }).error ?? 'Notification failed');
    }
  };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function buildSlipUploadedHostEmail(
  booking: NotifiableBooking,
  context: { hostEmail: string; listingTitle: string }
) {
  const subject = `New Transfer Slip to review · ${context.listingTitle}`;
  const total = `฿${booking.total.toLocaleString('en-US')}`;
  const text = `${booking.guest_name} uploaded a PromptPay Transfer Slip (${total}, ticket ${booking.ticket_code}). Their seats are held until you approve or reject it.`;
  return {
    to: context.hostEmail,
    subject,
    text,
    html: `<p>${escapeHtml(text)}</p>`,
    tags: [{ name: 'event', value: 'slip_uploaded' }],
  };
}

/** Notifier that sends Host emails directly through an EmailTransport (tests / local tooling). */
export function createTransportNotifier(
  transport: EmailTransport,
  resolveContext: (
    booking: NotifiableBooking
  ) => Promise<{ hostEmail: string; listingTitle: string }>
): BookingNotifier {
  return async (event, booking) => {
    if (event !== 'slip_uploaded') return;
    const context = await resolveContext(booking);
    await transport.send(buildSlipUploadedHostEmail(booking, context));
  };
}

export { createResendEmailTransport };
