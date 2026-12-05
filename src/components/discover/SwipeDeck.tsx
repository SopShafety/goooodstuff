import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronUp,
  Heart,
  SearchX,
  Share2,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { DISCOVER_DATES, formatPrice } from '../../data/activities';
import { useAppStore } from '../../store/AppStoreContext';
import { CategoryIcon } from '../CategoryIcon';
import type { Activity } from '../../types';
import { createActivityNavState } from '../../utils/navigation';

interface SwipeDeckProps {
  activities: Activity[];
  selectedDate: string | null;
  activeFilterCount: number;
  onOpenFilters: () => void;
  onResetFilters: () => void;
}

function getSwipeSlotLabel(activity: Activity, selectedDate: string | null): string {
  if (!selectedDate) return activity.nextSlotLabel;
  const times = activity.slots[selectedDate];
  if (!times || times.length === 0) return activity.nextSlotLabel;
  const dateInfo = DISCOVER_DATES.find((d) => d.iso === selectedDate);
  return dateInfo ? `${dateInfo.dayShort} ${times[0]}` : times[0];
}

export function SwipeDeck({
  activities,
  selectedDate,
  activeFilterCount,
  onOpenFilters,
  onResetFilters,
}: SwipeDeckProps) {
  const { isSaved, toggleSave, showToast } = useAppStore();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  // Reset scroll position when filtered list changes
  useEffect(() => {
    setActiveIndex(0);
    if (scrollerRef.current) {
      scrollerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activities]);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el || el.clientHeight === 0) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    const bounded = Math.max(0, Math.min(activities.length - 1, idx));
    if (bounded !== activeIndex) {
      setActiveIndex(bounded);
    }
  };

  const scrollToNext = (currentIdx: number) => {
    const el = scrollerRef.current;
    if (!el || currentIdx >= activities.length - 1) return;
    el.scrollTo({
      top: (currentIdx + 1) * el.clientHeight,
      behavior: 'smooth',
    });
  };

  const handleShare = async (slug: string) => {
    const base = import.meta.env.BASE_URL.endsWith('/')
      ? import.meta.env.BASE_URL
      : `${import.meta.env.BASE_URL}/`;
    const shareUrl = new URL(`activity/${slug}`, `${window.location.origin}${base}`).toString();
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareUrl);
      }
    } catch {
      // Fallback silently — toast still confirms action in POC environment
    }
    showToast('Link copied to clipboard');
  };

  return (
    <div className="relative flex flex-1 overflow-hidden px-3 pb-3">
      <div className="relative flex h-full w-full flex-col overflow-hidden rounded-[28px] bg-[var(--ink)]">
        {/* Top Floating Controls: Live Counter + Filters */}
        {activities.length > 0 && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute left-1/2 top-3.5 z-20 -translate-x-1/2 rounded-full bg-black/55 px-3.5 py-1 text-xs font-semibold tracking-wide text-white backdrop-blur-md"
          >
            {activeIndex + 1} / {activities.length}
          </div>
        )}

        <button
          type="button"
          onClick={onOpenFilters}
          aria-label={
            activeFilterCount > 0
              ? `Open filters (${activeFilterCount} active)`
              : 'Open filters'
          }
          className="absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white text-foreground shadow-md transition hover:bg-secondary active:scale-95"
        >
          <SlidersHorizontal size={17} strokeWidth={2} />
          {activeFilterCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--brand)] px-1 text-[10px] font-extrabold text-[var(--brand-foreground)] shadow-sm">
              {activeFilterCount}
            </span>
          )}
        </button>

        {activities.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center text-white">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-white/80">
              <SearchX size={26} strokeWidth={1.8} />
            </div>
            <h3 className="gs-title mt-4 text-3xl text-white">
              No activities match
            </h3>
            <p className="mt-1.5 text-sm text-white/70">
              Reset your filters or pick another date to keep exploring Bangkok.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="gs-btn mt-6 bg-[var(--brand)] px-7 text-[13px] text-[var(--brand-foreground)]"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div
            ref={scrollerRef}
            onScroll={handleScroll}
            className="no-scrollbar h-full w-full snap-y snap-mandatory overflow-y-auto scroll-smooth"
            aria-label="Swipe through activities"
          >
            {activities.map((activity, idx) => {
              const saved = isSaved(activity.slug);
              const isLast = idx === activities.length - 1;
              const hero = activity.images[0];
              const slotLabel = getSwipeSlotLabel(activity, selectedDate);

              return (
                <section
                  key={activity.slug}
                  className="relative h-full w-full shrink-0 snap-start snap-always overflow-hidden"
                  aria-label={activity.title}
                >
                  {/* Full-bleed Photo */}
                  <img
                    src={hero.url}
                    alt={hero.alt}
                    className="h-full w-full object-cover"
                  />

                  {/* Smooth bottom gradient scrim */}
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/92 via-black/35 via-45% to-black/20"
                    aria-hidden="true"
                  />

                  {/* Bottom Content Overlay */}
                  <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col px-4 pb-3 pt-14">
                    <div className="mb-4 flex items-end justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        {/* Category badge */}
                        <span className="mb-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/18 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.1em] text-white backdrop-blur-md">
                          <CategoryIcon
                            category={activity.category}
                            size={12}
                            strokeWidth={2.2}
                          />
                          {activity.category}
                        </span>

                        {/* Title */}
                        <h2 className="gs-title text-[32px] leading-[1.05] text-white">
                          {activity.title}
                        </h2>

                        {/* Neighborhood, slot & rating */}
                        <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] font-semibold text-white/95">
                          <span>{activity.neighborhood}</span>
                          <span className="text-white/55">·</span>
                          <span>{slotLabel}</span>
                          <span className="text-white/55">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Star
                              size={12}
                              className="fill-white text-white"
                              aria-hidden="true"
                            />
                            {activity.rating.toFixed(1)}
                          </span>
                        </p>

                        {/* Price & duration */}
                        <p className="mt-1 text-[13.5px] text-white/90">
                          <span className="font-bold text-white">
                            {formatPrice(activity.price)}
                          </span>{' '}
                          <span className="text-white/75">
                            · {activity.durationLabel}
                          </span>
                        </p>
                      </div>

                      {/* Right floating Save + Share actions */}
                      <div className="flex shrink-0 flex-col items-center gap-2.5">
                        <button
                          type="button"
                          aria-label={
                            saved
                              ? `Remove ${activity.title} from saved`
                              : `Save ${activity.title}`
                          }
                          aria-pressed={saved}
                          onClick={() => {
                            const added = toggleSave(activity.slug);
                            showToast(
                              added
                                ? 'Saved to your favorites'
                                : 'Removed from saved'
                            );
                          }}
                          className={`flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition active:scale-90 ${
                            saved
                              ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--brand-foreground)] shadow-[0_6px_18px_rgba(62,240,72,0.45)]'
                              : 'border-white/25 bg-white/18 text-white hover:bg-white/28'
                          }`}
                        >
                          <Heart
                            size={19}
                            strokeWidth={2}
                            fill={saved ? 'currentColor' : 'none'}
                          />
                        </button>

                        <button
                          type="button"
                          aria-label={`Share ${activity.title}`}
                          onClick={() => handleShare(activity.slug)}
                          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-white/18 text-white backdrop-blur-md transition hover:bg-white/28 active:scale-90"
                        >
                          <Share2 size={18} strokeWidth={2} />
                        </button>
                      </div>
                    </div>

                    {/* Primary CTA */}
                    <Link
                      to={`/activity/${activity.slug}`}
                      state={createActivityNavState('/discover')}
                      className="gs-btn w-full bg-[var(--brand)] text-[var(--brand-foreground)] shadow-[0_8px_24px_-6px_rgba(62,240,72,0.55)] hover:opacity-95"
                    >
                      <span>View Activity</span>
                      <ArrowRight size={17} strokeWidth={2.4} aria-hidden="true" />
                    </Link>

                    {/* Swipe Up Hint */}
                    {!isLast ? (
                      <button
                        type="button"
                        onClick={() => scrollToNext(idx)}
                        className="mt-2.5 flex animate-pulse items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white/75 transition hover:text-white"
                      >
                        <ChevronUp size={13} strokeWidth={2.5} aria-hidden="true" />
                        <span>Swipe up</span>
                      </button>
                    ) : (
                      <div className="mt-2.5 h-[15px]" aria-hidden="true" />
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
