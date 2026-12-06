interface BookingCalendarProps {
  /** Map of ISO date (YYYY-MM-DD) -> available time slots */
  slots: Record<string, string[]>;
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
}

const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const YEAR = 2026;
const MONTH_INDEX = 7; // August (0-indexed)
const DAYS_IN_AUGUST = 31;

function toIso(day: number): string {
  return `${YEAR}-08-${String(day).padStart(2, '0')}`;
}

export function BookingCalendar({
  slots,
  selectedDate,
  onSelectDate,
}: BookingCalendarProps) {
  // Monday-first offset: JS getDay() returns 0=Sun..6=Sat -> (day + 6) % 7
  const firstDayOffset = (new Date(YEAR, MONTH_INDEX, 1).getDay() + 6) % 7;

  const cells: Array<{ day: number | null; iso?: string }> = [];
  for (let i = 0; i < firstDayOffset; i++) {
    cells.push({ day: null });
  }
  for (let day = 1; day <= DAYS_IN_AUGUST; day++) {
    cells.push({ day, iso: toIso(day) });
  }

  return (
    <section aria-label="August 2026 calendar">
      <h2 className="text-[15px] font-bold text-foreground">August 2026</h2>

      {/* Weekday header */}
      <div className="mt-3 grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAYS.map((dayLabel) => (
          <span
            key={dayLabel}
            className="text-[10px] font-semibold tracking-wider text-muted-foreground"
          >
            {dayLabel}
          </span>
        ))}
      </div>

      {/* Day cells */}
      <div className="mt-2 grid grid-cols-7 gap-1.5">
        {cells.map((cell, idx) => {
          if (cell.day === null || !cell.iso) {
            return <div key={`empty-${idx}`} className="h-11" />;
          }

          const iso = cell.iso;
          const daySlots = slots[iso];
          const isAvailable = Array.isArray(daySlots) && daySlots.length > 0;
          const isSelected = selectedDate === iso;

          if (!isAvailable) {
            return (
              <button
                key={iso}
                type="button"
                disabled
                aria-label={`August ${cell.day}, 2026 — unavailable`}
                className="flex h-11 items-center justify-center rounded-2xl text-[14px] font-medium text-muted-foreground/45 line-through"
              >
                {cell.day}
              </button>
            );
          }

          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDate(iso)}
              aria-pressed={isSelected}
              aria-label={`August ${cell.day}, 2026 — ${daySlots.length} available ${
                daySlots.length === 1 ? 'time' : 'times'
              }`}
              className={`flex h-11 flex-col items-center justify-center rounded-2xl border text-[14px] font-bold transition active:scale-95 ${
                isSelected
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                  : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
              }`}
            >
              <span className="leading-none">{cell.day}</span>
              {!isSelected && (
                <span
                  aria-hidden="true"
                  className="mt-1 h-1.5 w-1.5 rounded-full bg-brand"
                />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
