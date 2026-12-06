import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Minus, Plus, UserPlus, X } from 'lucide-react';
import type { Activity, Booking } from '../../types';
import { formatDateShort, formatPrice } from '../../data/activities';
import { useAppStore } from '../../store/AppStoreContext';

interface AddWalkInModalProps {
  open: boolean;
  workshop: Activity;
  defaultDate?: string;
  onClose: () => void;
  onAdded?: (booking: Booking) => void;
}

export function AddWalkInModal({
  open,
  workshop,
  defaultDate,
  onClose,
  onAdded,
}: AddWalkInModalProps) {
  const { addWalkInGuest } = useAppStore();

  const availableDates = useMemo(() => {
    const slotDates = Object.keys(workshop.slots)
      .filter((d) => (workshop.slots[d]?.length ?? 0) > 0)
      .sort();
    if (slotDates.length > 0) return slotDates;
    return workshop.defaultDate ? [workshop.defaultDate] : [];
  }, [workshop.slots, workshop.defaultDate]);

  const initialDate = useMemo(() => {
    if (defaultDate && availableDates.includes(defaultDate)) {
      return defaultDate;
    }
    return availableDates[0] ?? workshop.defaultDate;
  }, [defaultDate, availableDates, workshop.defaultDate]);

  const [guestName, setGuestName] = useState('');
  const [guestContact, setGuestContact] = useState('');
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedTime, setSelectedTime] = useState(
    () => workshop.slots[initialDate]?.[0] ?? workshop.defaultTime
  );
  const [adults, setAdults] = useState(1);
  const [youth, setYouth] = useState(0);
  const [guestNote, setGuestNote] = useState('');
  const [checkInNow, setCheckInNow] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  // Reset form cleanly whenever the modal opens
  useEffect(() => {
    if (!open) return;
    const nextDate = initialDate;
    const nextTimes = workshop.slots[nextDate] ?? [];
    setGuestName('');
    setGuestContact('');
    setSelectedDate(nextDate);
    setSelectedTime(nextTimes[0] ?? workshop.defaultTime);
    setAdults(1);
    setYouth(0);
    setGuestNote('');
    setCheckInNow(false);
    setNameError(null);
  }, [open, initialDate, workshop.slots, workshop.defaultTime]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const timeSlots =
    workshop.slots[selectedDate] && workshop.slots[selectedDate].length > 0
      ? workshop.slots[selectedDate]
      : [workshop.defaultTime];

  const maxGuests = Math.max(1, workshop.maxGroupSize);
  const totalGuests = adults + youth;
  const liveTotal =
    adults * workshop.price + (workshop.youthAllowed ? youth * workshop.youthPrice : 0);

  const handleSelectDate = (dateIso: string) => {
    setSelectedDate(dateIso);
    const nextSlots = workshop.slots[dateIso] ?? [];
    if (nextSlots.length > 0 && !nextSlots.includes(selectedTime)) {
      setSelectedTime(nextSlots[0]);
    } else if (nextSlots.length === 0) {
      setSelectedTime(workshop.defaultTime);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = guestName.trim();
    if (!trimmedName) {
      setNameError('Please enter the guest’s name');
      return;
    }

    const created = addWalkInGuest({
      activitySlug: workshop.slug,
      guestName: trimmedName,
      guestContact: guestContact.trim() || undefined,
      guestNote: guestNote.trim() || undefined,
      dateIso: selectedDate,
      time: selectedTime || workshop.defaultTime,
      adults,
      youth: workshop.youthAllowed ? youth : 0,
      checkInNow,
    });

    onAdded?.(created);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Add walk-in guest"
    >
      <div className="relative flex h-full w-full max-w-md items-end justify-center">
        {/* Scrim */}
        <button
          type="button"
          aria-label="Close modal"
          onClick={onClose}
          className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]"
        />

        {/* Slide-up bottom sheet */}
        <div className="relative z-10 flex max-h-[92vh] w-full flex-col rounded-t-[28px] bg-background shadow-2xl">
          {/* Handle + Header */}
          <div className="shrink-0 px-5 pb-3 pt-3">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand/20 text-brand-foreground">
                    <UserPlus size={15} aria-hidden="true" />
                  </span>
                  <h2 className="gs-title text-[28px] leading-none text-foreground">
                    Add Walk-in Guest
                  </h2>
                </div>
                <p className="mt-1 truncate text-[13px] text-muted-foreground">
                  {workshop.title}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground transition hover:bg-border/70 active:scale-95"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Form body */}
          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-5 pt-1">
              {/* Guest Name */}
              <div>
                <label
                  htmlFor="walkin-guest-name"
                  className="block text-[13px] font-bold text-foreground"
                >
                  Guest Name <span className="text-destructive">*</span>
                </label>
                <input
                  id="walkin-guest-name"
                  type="text"
                  autoFocus
                  value={guestName}
                  onChange={(e) => {
                    setGuestName(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                  placeholder="e.g. Somchai K."
                  className={`mt-1.5 w-full rounded-2xl border bg-white px-4 py-3 text-[14px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground ${
                    nameError
                      ? 'border-destructive focus:ring-destructive/20'
                      : 'border-border focus:border-ink focus:ring-ink/10'
                  }`}
                />
                {nameError && (
                  <p className="mt-1 text-[12px] font-medium text-destructive">
                    {nameError}
                  </p>
                )}
              </div>

              {/* Phone or Email */}
              <div>
                <label
                  htmlFor="walkin-guest-contact"
                  className="block text-[13px] font-bold text-foreground"
                >
                  Phone or Email{' '}
                  <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <input
                  id="walkin-guest-contact"
                  type="text"
                  value={guestContact}
                  onChange={(e) => setGuestContact(e.target.value)}
                  placeholder="081-234-5678 or somchai@example.com"
                  className="mt-1.5 w-full rounded-2xl border border-border bg-white px-4 py-3 text-[14px] text-foreground placeholder:text-muted-foreground focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10 disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
                />
              </div>

              {/* Session Date */}
              <div>
                <p className="text-[13px] font-bold text-foreground">Session Date</p>
                <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
                  {availableDates.map((dateIso) => {
                    const active = dateIso === selectedDate;
                    return (
                      <button
                        key={dateIso}
                        type="button"
                        onClick={() => handleSelectDate(dateIso)}
                        aria-pressed={active}
                        className={`shrink-0 rounded-full border px-3.5 py-2 text-[13px] font-bold transition active:scale-95 ${
                          active
                            ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                            : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
                        }`}
                      >
                        {formatDateShort(dateIso)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Time Slot */}
              <div>
                <p className="text-[13px] font-bold text-foreground">Time Slot</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {timeSlots.map((slot) => {
                    const active = slot === selectedTime;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedTime(slot)}
                        aria-pressed={active}
                        className={`rounded-full border px-4 py-2 text-[13px] font-bold transition active:scale-95 ${
                          active
                            ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                            : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Participants */}
              <div>
                <div className="flex items-baseline justify-between">
                  <p className="text-[13px] font-bold text-foreground">Participants</p>
                  <span className="text-[12px] font-medium text-muted-foreground">
                    {totalGuests} / {maxGuests} max
                  </span>
                </div>

                <div className="mt-2 space-y-3 rounded-3xl border border-border bg-secondary/50 p-4">
                  {/* Adult stepper */}
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[14px] font-bold text-foreground">
                        Adult (18+)
                      </p>
                      <p className="text-[12px] text-muted-foreground">
                        {formatPrice(workshop.price)} each
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setAdults((a) => (a > 0 && a + youth > 1 ? a - 1 : a))
                        }
                        disabled={adults <= 0 || totalGuests <= 1}
                        aria-label="Decrease adults"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground transition hover:bg-secondary active:scale-95 disabled:opacity-35"
                      >
                        <Minus size={14} />
                      </button>
                      <span
                        className="min-w-[1.5rem] text-center text-[15px] font-bold tabular-nums text-foreground"
                        aria-live="polite"
                      >
                        {adults}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setAdults((a) => (totalGuests < maxGuests ? a + 1 : a))
                        }
                        disabled={totalGuests >= maxGuests}
                        aria-label="Increase adults"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground transition hover:bg-secondary active:scale-95 disabled:opacity-35"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Youth stepper (shown if youthAllowed) */}
                  {workshop.youthAllowed && (
                    <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-3">
                      <div>
                        <p className="text-[14px] font-bold text-foreground">
                          Youth (8–17)
                        </p>
                        <p className="text-[12px] text-muted-foreground">
                          {formatPrice(workshop.youthPrice)} each
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setYouth((y) => (y > 0 && adults + y > 1 ? y - 1 : y))
                          }
                          disabled={youth <= 0 || totalGuests <= 1}
                          aria-label="Decrease youth"
                          className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground transition hover:bg-secondary active:scale-95 disabled:opacity-35"
                        >
                          <Minus size={14} />
                        </button>
                        <span
                          className="min-w-[1.5rem] text-center text-[15px] font-bold tabular-nums text-foreground"
                          aria-live="polite"
                        >
                          {youth}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setYouth((y) => (totalGuests < maxGuests ? y + 1 : y))
                          }
                          disabled={totalGuests >= maxGuests}
                          aria-label="Increase youth"
                          className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground transition hover:bg-secondary active:scale-95 disabled:opacity-35"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Live total preview */}
                  <div className="flex items-center justify-between border-t border-border/70 pt-3">
                    <span className="text-[13px] font-semibold text-muted-foreground">
                      Estimated total
                    </span>
                    <span className="text-[17px] font-bold tabular-nums text-foreground">
                      {formatPrice(liveTotal)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label
                  htmlFor="walkin-guest-note"
                  className="block text-[13px] font-bold text-foreground"
                >
                  Notes{' '}
                  <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <textarea
                  id="walkin-guest-note"
                  rows={2}
                  value={guestNote}
                  onChange={(e) => setGuestNote(e.target.value)}
                  placeholder="Paid cash at door · vegetarian"
                  className="mt-1.5 w-full resize-none rounded-2xl border border-border bg-white px-4 py-2.5 text-[14px] text-foreground placeholder:text-muted-foreground focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10 disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
                />
              </div>

              {/* Check in immediately toggle */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2
                    size={18}
                    className={checkInNow ? 'text-brand-foreground' : 'text-muted-foreground'}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-[14px] font-bold text-foreground">
                      Check in immediately
                    </p>
                    <p className="text-[12px] text-muted-foreground">
                      Mark guest as Checked In upon adding
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={checkInNow}
                  aria-label="Check in immediately"
                  onClick={() => setCheckInNow((v) => !v)}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    checkInNow ? 'bg-brand' : 'bg-border'
                  }`}
                >
                  <span
                    className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                      checkInNow ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Sticky CTA footer */}
            <div className="shrink-0 border-t border-border bg-background/95 px-5 py-3.5 backdrop-blur-md">
              <button
                type="submit"
                className="gs-btn w-full bg-brand px-6 text-brand-foreground shadow-sm hover:brightness-[0.98]"
              >
                ADD WALK-IN GUEST
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
