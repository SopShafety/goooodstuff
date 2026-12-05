import { useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, SearchX, Star } from 'lucide-react';
import { DISCOVER_DATES, formatPrice } from '../../data/activities';
import { CategoryIcon } from '../CategoryIcon';
import type { Activity } from '../../types';
import { createActivityNavState } from '../../utils/navigation';

interface ActivityCardGridProps {
  activities: Activity[];
  selectedSlug: string | null;
  selectedDate: string | null;
  onPinClick: (slug: string) => void;
  onResetFilters: () => void;
}

interface GridItem {
  activity: Activity;
  spanTwo: boolean;
}

/**
 * Arranges featuredSpan cards cleanly in a 2-column grid without leaving
 * mid-grid single-column orphaned gaps.
 */
function arrangeGridItems(activities: Activity[]): GridItem[] {
  const remaining = [...activities];
  const result: GridItem[] = [];
  let colOffset = 0; // 0 = start of row, 1 = right column of row

  while (remaining.length > 0) {
    const next = remaining[0];

    if (next.featuredSpan) {
      if (colOffset === 0) {
        remaining.shift();
        result.push({ activity: next, spanTwo: true });
        colOffset = 0;
      } else {
        // Look ahead for a non-featured card to pair into the right column first
        const pairIdx = remaining.findIndex((a, idx) => idx > 0 && !a.featuredSpan);
        if (pairIdx !== -1) {
          const [partner] = remaining.splice(pairIdx, 1);
          result.push({ activity: partner, spanTwo: false });
          colOffset = 0;
        } else {
          // No regular card left to pair — render as normal 1-col to stay balanced
          remaining.shift();
          result.push({ activity: next, spanTwo: false });
          colOffset = 0;
        }
      }
    } else {
      remaining.shift();
      result.push({ activity: next, spanTwo: false });
      colOffset = (colOffset + 1) % 2;
    }
  }

  return result;
}

function getSlotLabelForDate(activity: Activity, selectedDate: string | null): string {
  if (!selectedDate) return activity.nextSlotLabel;
  const times = activity.slots[selectedDate];
  if (!times || times.length === 0) return activity.nextSlotLabel;
  const dateInfo = DISCOVER_DATES.find((d) => d.iso === selectedDate);
  const dayPrefix = dateInfo ? dateInfo.dayShort : '';
  return dayPrefix ? `${dayPrefix} ${times[0]}` : times[0];
}

export function ActivityCardGrid({
  activities,
  selectedSlug,
  selectedDate,
  onPinClick,
  onResetFilters,
}: ActivityCardGridProps) {
  const navigate = useNavigate();
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  const gridItems = useMemo(() => arrangeGridItems(activities), [activities]);

  useEffect(() => {
    if (!selectedSlug) return;
    const node = cardRefs.current[selectedSlug];
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedSlug]);

  if (activities.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl bg-secondary/70 px-6 py-10 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-muted-foreground shadow-xs">
          <SearchX size={22} strokeWidth={1.9} />
        </div>
        <h3 className="gs-title mt-3.5 text-2xl text-foreground">
          No activities found
        </h3>
        <p className="mt-1 max-w-[240px] text-xs leading-relaxed text-muted-foreground">
          Try clearing a filter, picking another date, or broadening your search.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-4 rounded-full bg-[var(--ink)] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[var(--ink-foreground)] transition hover:opacity-90 active:scale-95"
        >
          Reset filters
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      {gridItems.map(({ activity, spanTwo }) => {
        const isSelected = selectedSlug === activity.slug;
        const slotLabel = getSlotLabelForDate(activity, selectedDate);
        const heroImage = activity.images[0];

        return (
          <article
            key={activity.slug}
            ref={(el) => {
              cardRefs.current[activity.slug] = el;
            }}
            onClick={() =>
              navigate(`/activity/${activity.slug}`, {
                state: createActivityNavState('/discover'),
              })
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                navigate(`/activity/${activity.slug}`, {
                  state: createActivityNavState('/discover'),
                });
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={`${activity.title} in ${activity.neighborhood}, ${formatPrice(activity.price)}`}
            className={`group flex cursor-pointer flex-col overflow-hidden rounded-[24px] transition-all duration-200 active:scale-[0.985] ${
              spanTwo ? 'col-span-2' : 'col-span-1'
            } ${
              isSelected
                ? 'bg-[var(--brand)]/12 ring-2 ring-[var(--brand)] shadow-md'
                : 'bg-secondary/75 hover:bg-secondary'
            }`}
          >
            {/* Photo */}
            <div
              className={`relative w-full overflow-hidden rounded-[22px] bg-slate-200 ${
                spanTwo ? 'aspect-[16/9]' : 'aspect-[4/3]'
              }`}
            >
              <img
                src={heroImage.url}
                alt={heroImage.alt}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <span
                className="absolute left-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-foreground shadow-xs"
                title={activity.category}
              >
                <CategoryIcon
                  category={activity.category}
                  size={15}
                  strokeWidth={2}
                />
              </span>
            </div>

            {/* Card details */}
            <div className="flex flex-1 flex-col justify-between px-3 pb-3 pt-2.5">
              <div>
                <h3
                  className={`gs-title line-clamp-2 text-foreground ${
                    spanTwo ? 'text-[23px]' : 'text-[18px]'
                  }`}
                >
                  {activity.title}
                </h3>
                <p className="mt-0.5 truncate text-[11.5px] font-medium text-muted-foreground">
                  {activity.neighborhood} · {slotLabel}
                </p>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-1">
                <span className="text-[13.5px] font-bold text-foreground">
                  {formatPrice(activity.price)}
                </span>

                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-0.5 text-[11.5px] font-medium text-slate-600">
                    <Star
                      size={11}
                      className="fill-slate-500 text-slate-500"
                      aria-hidden="true"
                    />
                    {activity.rating.toFixed(1)}
                  </span>

                  <button
                    type="button"
                    aria-label={`Show ${activity.title} on the map`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onPinClick(activity.slug);
                    }}
                    className={`flex h-7 w-7 items-center justify-center rounded-full border transition active:scale-90 ${
                      isSelected
                        ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--brand-foreground)]'
                        : 'border-border/90 bg-white text-foreground hover:border-ink/40 hover:bg-secondary'
                    }`}
                  >
                    <MapPin size={13} strokeWidth={2.2} />
                  </button>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
