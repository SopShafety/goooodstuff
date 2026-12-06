import { useCallback, useMemo, useState } from 'react';
import {
  Calendar,
  Menu,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ALL_CATEGORIES, formatDateShort } from '../data/activities';
import {
  getPersonalizationScore,
  useAppStore,
} from '../store/AppStoreContext';
import { CategoryIcon } from '../components/CategoryIcon';
import { NavDrawer } from '../components/NavDrawer';
import { ActivityCardGrid } from '../components/discover/ActivityCardGrid';
import { DateStrip } from '../components/discover/DateStrip';
import {
  EMPTY_SHEET_FILTERS,
  FiltersSheet,
  type SheetFilters,
} from '../components/discover/FiltersSheet';
import { SortDropdown } from '../components/discover/SortDropdown';
import type {
  Activity,
  ActivityCategory,
  SortOption,
  UserProfile,
} from '../types';

const NEAR_ME_MAX_KM = 3.0;

function getSoonestKey(activity: Activity, selectedDate: string | null): string {
  if (selectedDate && activity.slots[selectedDate]?.length) {
    return `${selectedDate} ${activity.slots[selectedDate][0]}`;
  }
  if (activity.nextSession) {
    return `${activity.nextSession.dateIso} ${activity.nextSession.startTime}`;
  }
  const dates = Object.keys(activity.slots).sort();
  if (dates.length > 0) {
    const firstDate = dates[0];
    const firstTime = activity.slots[firstDate]?.[0] ?? activity.defaultTime;
    return `${firstDate} ${firstTime}`;
  }
  return `9999-12-31 ${activity.defaultTime}`;
}

function filterActivitiesList(
  all: Activity[],
  search: string,
  selectedDate: string | null,
  sheetFilters: SheetFilters
): Activity[] {
  const query = search.trim().toLowerCase();

  return all.filter((activity) => {
    if (query) {
      const haystack = [
        activity.title,
        activity.neighborhood,
        activity.category,
        activity.customCategoryLabel ?? '',
        activity.meetingPoint,
        activity.hostName,
        activity.tagline,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    if (selectedDate) {
      const daySlots = activity.slots[selectedDate];
      if (!daySlots || daySlots.length === 0) return false;
    }

    if (
      sheetFilters.categories.length > 0 &&
      !sheetFilters.categories.includes(activity.category)
    ) {
      return false;
    }

    if (sheetFilters.where === 'near-me' && activity.distanceKm > NEAR_ME_MAX_KM) {
      return false;
    }

    if (
      sheetFilters.timeOfDay.length > 0 &&
      !sheetFilters.timeOfDay.includes(activity.timeOfDay)
    ) {
      return false;
    }

    if (
      sheetFilters.budgetTiers.length > 0 &&
      !sheetFilters.budgetTiers.includes(activity.budgetTier)
    ) {
      return false;
    }

    if (
      sheetFilters.durationBuckets.length > 0 &&
      !sheetFilters.durationBuckets.includes(activity.durationBucket)
    ) {
      return false;
    }

    return true;
  });
}

function sortActivitiesList(
  list: Activity[],
  sortBy: SortOption,
  selectedDate: string | null,
  profile: UserProfile
): Activity[] {
  const copy = [...list];
  switch (sortBy) {
    case 'for-you':
      return copy.sort((a, b) => {
        const scoreDiff =
          getPersonalizationScore(b, profile).score -
          getPersonalizationScore(a, profile).score;
        if (scoreDiff !== 0) return scoreDiff;
        const ratingDiff = b.rating - a.rating;
        if (ratingDiff !== 0) return ratingDiff;
        const hostDiff = (b.isHostCreated ? 1 : 0) - (a.isHostCreated ? 1 : 0);
        if (hostDiff !== 0) return hostDiff;
        return b.reviewCount - a.reviewCount;
      });
    case 'top-rated':
      return copy.sort(
        (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount
      );
    case 'price-low':
      return copy.sort((a, b) => a.price - b.price);
    case 'soonest':
      return copy.sort((a, b) =>
        getSoonestKey(a, selectedDate).localeCompare(
          getSoonestKey(b, selectedDate)
        )
      );
  }
}

export function DiscoverPage() {
  const {
    allActivities,
    listingsLoading,
    listingsError,
    refreshPublicListings,
    profile,
  } = useAppStore();

  const hasPersonalizationPrefs =
    profile.interests.length > 0 ||
    (profile.customCategories?.length ?? 0) > 0 ||
    profile.savedAreas.length > 0;

  const hasOtherCategoryActivities = useMemo(
    () => allActivities.some((activity) => activity.category === 'Other'),
    [allActivities]
  );

  const discoverCategories = useMemo<ActivityCategory[]>(
    () =>
      hasOtherCategoryActivities ? [...ALL_CATEGORIES, 'Other'] : ALL_CATEGORIES,
    [hasOtherCategoryActivities]
  );

  // Shell overlays
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);

  // Discover state
  const [search, setSearch] = useState('');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [sheetFilters, setSheetFilters] =
    useState<SheetFilters>(EMPTY_SHEET_FILTERS);
  const [sortBy, setSortBy] = useState<SortOption>(() =>
    hasPersonalizationPrefs ? 'for-you' : 'top-rated'
  );

  // Filtered & sorted listings
  const filteredActivities = useMemo(() => {
    const matching = filterActivitiesList(
      allActivities,
      search,
      selectedDate,
      sheetFilters
    );
    return sortActivitiesList(matching, sortBy, selectedDate, profile);
  }, [allActivities, search, selectedDate, sheetFilters, sortBy, profile]);

  const matchedSlugs = useMemo(() => {
    const set = new Set<string>();
    if (!hasPersonalizationPrefs) return set;
    for (const activity of filteredActivities) {
      if (getPersonalizationScore(activity, profile).score > 0) {
        set.add(activity.slug);
      }
    }
    return set;
  }, [filteredActivities, hasPersonalizationPrefs, profile]);

  const showForYouContext =
    sortBy === 'for-you' && hasPersonalizationPrefs && matchedSlugs.size > 0;

  const firstName = profile.name.trim().split(/\s+/)[0] || 'you';

  const getMatchCountForDraft = useCallback(
    (draft: SheetFilters) =>
      filterActivitiesList(allActivities, search, selectedDate, draft).length,
    [allActivities, search, selectedDate]
  );

  const activeFilterCount = useMemo(() => {
    return (
      sheetFilters.categories.length +
      (sheetFilters.where === 'near-me' ? 1 : 0) +
      sheetFilters.timeOfDay.length +
      sheetFilters.budgetTiers.length +
      sheetFilters.durationBuckets.length
    );
  }, [sheetFilters]);

  const hasActiveFilters = Boolean(
    search.trim() || selectedDate || activeFilterCount > 0
  );

  const allCategoriesActive = sheetFilters.categories.length === 0;

  const handleToggleCategory = (category: ActivityCategory) => {
    setSheetFilters((prev) => {
      const exists = prev.categories.includes(category);
      return {
        ...prev,
        categories: exists
          ? prev.categories.filter((c) => c !== category)
          : [...prev.categories, category],
      };
    });
  };

  const handleClearCategories = () => {
    setSheetFilters((prev) => ({ ...prev, categories: [] }));
  };

  const handleResetAllFilters = () => {
    setSearch('');
    setSelectedDate(null);
    setSheetFilters(EMPTY_SHEET_FILTERS);
  };

  // Summary strings
  const dateHeading = selectedDate ? formatDateShort(selectedDate) : 'Any date';
  const categorySummary =
    sheetFilters.categories.length === 0
      ? 'All listings'
      : sheetFilters.categories.length === 1
        ? sheetFilters.categories[0]
        : sheetFilters.categories.join(', ');

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-background">
      {/* Header Bar */}
      <header className="flex shrink-0 items-center justify-between px-4 pb-2.5 pt-3.5">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open menu"
          className="flex h-10 w-10 items-center justify-center rounded-full text-foreground transition hover:bg-secondary active:scale-95"
        >
          <Menu size={22} strokeWidth={2} />
        </button>

        <h1 className="gs-title text-[27px] text-foreground">Discover</h1>

        <button
          type="button"
          onClick={() => setFiltersOpen(true)}
          aria-label={
            activeFilterCount > 0
              ? `Open filters (${activeFilterCount} active)`
              : 'Open filters'
          }
          className={`relative flex h-10 w-10 items-center justify-center rounded-full border transition active:scale-95 ${
            activeFilterCount > 0
              ? 'border-[var(--ink)] bg-[var(--ink)] text-white shadow-xs'
              : 'border-border bg-background text-foreground hover:bg-secondary'
          }`}
        >
          <SlidersHorizontal size={17} strokeWidth={2} />
          {activeFilterCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--brand)] px-1 text-[10px] font-extrabold text-[var(--brand-foreground)] shadow-sm">
              {activeFilterCount}
            </span>
          )}
        </button>
      </header>

      {/* Search & Date Row */}
      <div className="flex shrink-0 items-center gap-2.5 px-4 pb-3">
        <div className="relative flex-1">
          <Search
            size={17}
            strokeWidth={2}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search workshops, studios, areas..."
            aria-label="Search workshops, studios, areas"
            className="h-11 w-full rounded-full border border-border bg-white pl-10 pr-9 text-sm text-foreground placeholder:text-muted-foreground transition focus:border-ink/40 focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/35 disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
          />
          {search.length > 0 && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-secondary text-muted-foreground transition hover:bg-border hover:text-foreground"
            >
              <X size={13} strokeWidth={2.4} />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setDateOpen((prev) => !prev)}
          aria-label="Choose a date"
          aria-expanded={dateOpen}
          className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition active:scale-95 ${
            selectedDate
              ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--brand)] shadow-xs'
              : dateOpen
                ? 'border-ink/40 bg-secondary text-foreground'
                : 'border-border bg-background text-foreground hover:bg-secondary/70'
          }`}
        >
          <Calendar size={18} strokeWidth={1.9} />
          {selectedDate && (
            <span
              className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[var(--brand)]"
              aria-hidden="true"
            />
          )}
        </button>
      </div>

      {/* Collapsible Inline Date Strip */}
      {dateOpen && (
        <DateStrip
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          onDone={() => setDateOpen(false)}
        />
      )}

      {/* Category Filter Strip */}
      <div
        role="region"
        aria-label="Filter by category"
        className="shrink-0 border-b border-border/60 pb-3"
      >
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto px-4">
          <button
            type="button"
            onClick={handleClearCategories}
            aria-pressed={allCategoriesActive}
            className={`h-9 shrink-0 rounded-full border px-4 text-xs font-bold transition active:scale-95 ${
              allCategoriesActive
                ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
            }`}
          >
            All
          </button>

          {discoverCategories.map((category) => {
            const active = sheetFilters.categories.includes(category);
            return (
              <button
                key={category}
                type="button"
                onClick={() => handleToggleCategory(category)}
                aria-pressed={active}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition active:scale-95 ${
                  active
                    ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                    : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
                }`}
              >
                <CategoryIcon
                  category={category}
                  size={14}
                  strokeWidth={2}
                  className={
                    active ? 'text-[var(--brand)]' : 'text-muted-foreground'
                  }
                />
                <span>{category}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Grid Workspace */}
      <main className="flex-1 overflow-y-auto px-4 pb-8 pt-3.5">
        {/* Summary & Sort Row */}
        <div className="mb-3.5 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="gs-title text-[22px] leading-tight text-foreground">
              {dateHeading}
            </h2>
            <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
              {listingsLoading
                ? 'Loading live Bangkok listings...'
                : `${categorySummary} · ${filteredActivities.length} ${
                    filteredActivities.length === 1 ? 'listing' : 'listings'
                  }`}
            </p>
            {showForYouContext && !listingsLoading && (
              <p className="mt-0.5 flex items-center gap-1.5 text-[11.5px] font-semibold text-foreground/80">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand)]"
                  aria-hidden="true"
                />
                <span className="truncate">Picked for {firstName}</span>
              </p>
            )}
          </div>

          <div className="shrink-0">
            <SortDropdown value={sortBy} onChange={setSortBy} align="right" />
          </div>
        </div>

        {/* Loading, Error, or Live 2-Column Grid */}
        {listingsLoading ? (
          <div
            className="grid grid-cols-2 gap-3.5"
            aria-label="Loading listings"
            aria-busy="true"
          >
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={`skeleton-${idx}`}
                className="flex flex-col overflow-hidden rounded-[24px] bg-secondary/75"
              >
                <div className="aspect-[4/3] w-full animate-pulse rounded-[22px] bg-border/60" />
                <div className="space-y-2 px-3 pb-3 pt-2.5">
                  <div className="h-4 w-4/5 animate-pulse rounded bg-border/70" />
                  <div className="h-3 w-3/5 animate-pulse rounded bg-border/50" />
                  <div className="mt-2 flex items-center justify-between">
                    <div className="h-3.5 w-12 animate-pulse rounded bg-border/60" />
                    <div className="h-3 w-10 animate-pulse rounded bg-border/50" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : listingsError ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-border bg-secondary/50 px-6 py-12 text-center">
            <h3 className="gs-title text-2xl text-foreground">
              Couldn&apos;t load listings
            </h3>
            <p className="mt-1 max-w-[260px] text-xs leading-relaxed text-muted-foreground">
              {listingsError}
            </p>
            <button
              type="button"
              onClick={() => void refreshPublicListings()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--ink)] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[var(--ink-foreground)] transition hover:opacity-90 active:scale-95"
            >
              <RefreshCw size={13} />
              <span>Retry</span>
            </button>
          </div>
        ) : (
          <ActivityCardGrid
            activities={filteredActivities}
            selectedDate={selectedDate}
            matchedSlugs={showForYouContext ? matchedSlugs : undefined}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={handleResetAllFilters}
          />
        )}
      </main>

      {/* Navigation Drawer */}
      <NavDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      {/* Filters Bottom Sheet */}
      <FiltersSheet
        open={filtersOpen}
        filters={sheetFilters}
        categories={discoverCategories}
        getMatchCount={getMatchCountForDraft}
        onApply={(next) => setSheetFilters(next)}
        onClose={() => setFiltersOpen(false)}
      />
    </div>
  );
}

export default DiscoverPage;
