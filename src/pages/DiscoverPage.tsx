import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Layers,
  Map as MapIcon,
  Menu,
  Search,
  X,
} from 'lucide-react';
import { formatDateShort } from '../data/activities';
import { useAppStore } from '../store/AppStoreContext';
import { NavDrawer } from '../components/NavDrawer';
import { BangkokVectorMap } from '../components/discover/BangkokVectorMap';
import { ActivityCardGrid } from '../components/discover/ActivityCardGrid';
import { DateStrip } from '../components/discover/DateStrip';
import {
  EMPTY_SHEET_FILTERS,
  FiltersSheet,
  type SheetFilters,
} from '../components/discover/FiltersSheet';
import { SortDropdown } from '../components/discover/SortDropdown';
import { SwipeDeck } from '../components/discover/SwipeDeck';
import type { Activity, ActivityCategory, SortOption } from '../types';
import { createActivityNavState } from '../utils/navigation';

type ViewMode = 'map' | 'swipe';
type SheetSnap = 'collapsed' | 'default' | 'expanded';

const NEAR_ME_MAX_KM = 3.0;

function getSoonestKey(activity: Activity, selectedDate: string | null): string {
  if (selectedDate && activity.slots[selectedDate]?.length) {
    return `${selectedDate} ${activity.slots[selectedDate][0]}`;
  }
  const dates = Object.keys(activity.slots).sort();
  if (dates.length > 0) {
    const firstDate = dates[0];
    const firstTime = activity.slots[firstDate]?.[0] ?? activity.defaultTime;
    return `${firstDate} ${firstTime}`;
  }
  return `${activity.defaultDate} ${activity.defaultTime}`;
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
  selectedDate: string | null
): Activity[] {
  const copy = [...list];
  switch (sortBy) {
    case 'nearest':
      return copy.sort((a, b) => a.distanceKm - b.distanceKm);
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
  const navigate = useNavigate();
  const { allActivities } = useAppStore();

  // Shell overlays
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);

  // Discover state
  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [search, setSearch] = useState('');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [sheetFilters, setSheetFilters] =
    useState<SheetFilters>(EMPTY_SHEET_FILTERS);
  const [sortBy, setSortBy] = useState<SortOption>('nearest');
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  // Bottom sheet resize / drag state
  const workspaceRef = useRef<HTMLDivElement>(null);
  const [workspaceHeight, setWorkspaceHeight] = useState(620);
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>('default');
  const [dragHeightPx, setDragHeightPx] = useState<number | null>(null);

  const sheetDragRef = useRef<{
    active: boolean;
    pointerId: number;
    startY: number;
    startHeight: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startY: 0,
    startHeight: 0,
    moved: false,
  });

  useEffect(() => {
    const el = workspaceRef.current;
    if (!el) return;

    const updateHeight = () => {
      const h = el.clientHeight;
      if (h > 0) setWorkspaceHeight(h);
    };

    updateHeight();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateHeight);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, [viewMode]);

  const snapHeights = useMemo(() => {
    const collapsed = 128;
    const defaultH = Math.max(205, Math.min(260, Math.round(workspaceHeight * 0.34)));
    const expanded = Math.max(defaultH + 120, workspaceHeight);
    return { collapsed, default: defaultH, expanded };
  }, [workspaceHeight]);

  const activeSheetHeightPx =
    dragHeightPx !== null ? dragHeightPx : snapHeights[sheetSnap];

  // Filtered & sorted activities
  const filteredActivities = useMemo(() => {
    const matching = filterActivitiesList(
      allActivities,
      search,
      selectedDate,
      sheetFilters
    );
    return sortActivitiesList(matching, sortBy, selectedDate);
  }, [allActivities, search, selectedDate, sheetFilters, sortBy]);

  // Clear selection if selected activity is filtered out
  useEffect(() => {
    if (
      selectedSlug &&
      !filteredActivities.some((a) => a.slug === selectedSlug)
    ) {
      setSelectedSlug(null);
    }
  }, [filteredActivities, selectedSlug]);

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
    setSelectedSlug(null);
  };

  const handleSelectMapPin = (slug: string | null) => {
    setSelectedSlug(slug);
    if (slug && sheetSnap === 'collapsed') {
      setSheetSnap('default');
    }
  };

  const handleCardPinClick = (slug: string) => {
    setSelectedSlug(slug);
    if (sheetSnap === 'expanded') {
      setSheetSnap('default');
    }
  };

  // Drag handle pointer handlers
  const handleSheetHandlePointerDown = (
    e: ReactPointerEvent<HTMLButtonElement>
  ) => {
    sheetDragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startY: e.clientY,
      startHeight: snapHeights[sheetSnap],
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleSheetHandlePointerMove = (
    e: ReactPointerEvent<HTMLButtonElement>
  ) => {
    const drag = sheetDragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    const deltaY = drag.startY - e.clientY; // positive when dragging up
    if (Math.abs(deltaY) > 4) {
      drag.moved = true;
    }

    const clamped = Math.max(
      snapHeights.collapsed,
      Math.min(snapHeights.expanded, drag.startHeight + deltaY)
    );
    setDragHeightPx(clamped);
  };

  const handleSheetHandlePointerUp = (
    e: ReactPointerEvent<HTMLButtonElement>
  ) => {
    const drag = sheetDragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    const wasClick = !drag.moved;
    const currentH = dragHeightPx ?? drag.startHeight;
    drag.active = false;
    setDragHeightPx(null);

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (wasClick) {
      setSheetSnap((prev) =>
        prev === 'expanded'
          ? 'default'
          : prev === 'collapsed'
            ? 'default'
            : 'expanded'
      );
      return;
    }

    // Snap to nearest threshold
    const lowMid = (snapHeights.collapsed + snapHeights.default) / 2;
    const highMid = (snapHeights.default + snapHeights.expanded) / 2;

    if (currentH < lowMid) {
      setSheetSnap('collapsed');
    } else if (currentH > highMid) {
      setSheetSnap('expanded');
    } else {
      setSheetSnap('default');
    }
  };

  // Summary strings
  const dateHeading = selectedDate ? formatDateShort(selectedDate) : 'Any date';
  const categorySummary =
    sheetFilters.categories.length === 0
      ? 'All activities'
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

        {/* Segmented Mode Toggle: Map + listings vs Swipe */}
        <div
          role="group"
          aria-label="Switch discover view"
          className="inline-flex items-center rounded-full border border-border bg-secondary/75 p-0.5"
        >
          <button
            type="button"
            onClick={() => setViewMode('map')}
            aria-label="Map and list view"
            aria-pressed={viewMode === 'map'}
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-all ${
              viewMode === 'map'
                ? 'bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <MapIcon size={15} strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('swipe')}
            aria-label="Swipe deck view"
            aria-pressed={viewMode === 'swipe'}
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-all ${
              viewMode === 'swipe'
                ? 'bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Layers size={15} strokeWidth={2} />
          </button>
        </div>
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
            placeholder="Search activities, places..."
            aria-label="Search activities, places"
            className="h-11 w-full rounded-full border border-border bg-background pl-10 pr-9 text-sm text-foreground placeholder:text-muted-foreground transition focus:border-ink/40 focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/35"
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

      {/* Main Content Workspace */}
      {viewMode === 'map' ? (
        <div
          ref={workspaceRef}
          className="relative flex-1 overflow-hidden"
        >
          {/* Bangkok Vector Map */}
          <BangkokVectorMap
            activities={filteredActivities}
            selectedSlug={selectedSlug}
            selectedCategories={sheetFilters.categories}
            activeFilterCount={activeFilterCount}
            sheetHeightPx={
              sheetSnap === 'expanded' ? snapHeights.default : activeSheetHeightPx
            }
            onSelectActivity={handleSelectMapPin}
            onOpenActivity={(slug) =>
              navigate(`/activity/${slug}`, {
                state: createActivityNavState('/discover'),
              })
            }
            onToggleCategory={handleToggleCategory}
            onClearCategories={handleClearCategories}
            onOpenFilters={() => setFiltersOpen(true)}
          />

          {/* Draggable / Expandable Bottom Sheet */}
          <section
            aria-label="Activity list"
            style={{ height: `${activeSheetHeightPx}px` }}
            className={`absolute inset-x-0 bottom-0 z-30 flex flex-col bg-white ${
              sheetSnap === 'expanded' && dragHeightPx === null
                ? 'rounded-t-none shadow-none'
                : 'rounded-t-[28px] shadow-[0_-10px_32px_rgba(15,23,42,0.12)]'
            } ${
              dragHeightPx !== null
                ? ''
                : 'transition-[height,border-radius] duration-300 ease-out'
            }`}
          >
            {/* Tactile Drag Handle */}
            <button
              type="button"
              aria-label="Drag to resize the activity list"
              onPointerDown={handleSheetHandlePointerDown}
              onPointerMove={handleSheetHandlePointerMove}
              onPointerUp={handleSheetHandlePointerUp}
              onPointerCancel={handleSheetHandlePointerUp}
              className="flex w-full shrink-0 cursor-ns-resize touch-none items-center justify-center pb-2 pt-3 focus:outline-none"
            >
              <span className="h-1 w-10 rounded-full bg-slate-300 transition-colors hover:bg-slate-400" />
            </button>

            {/* Sort Control */}
            <div className="shrink-0 px-4 pb-2">
              <SortDropdown value={sortBy} onChange={setSortBy} />
            </div>

            {/* Summary Row */}
            <div className="flex shrink-0 items-end justify-between gap-2 px-4 pb-3">
              <div className="min-w-0">
                <h2 className="gs-title text-[22px] leading-tight text-foreground">
                  {dateHeading}
                </h2>
                <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
                  {categorySummary} · {filteredActivities.length}{' '}
                  {filteredActivities.length === 1 ? 'activity' : 'activities'}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSheetSnap((prev) =>
                    prev === 'expanded' ? 'default' : 'expanded'
                  )
                }
                className="shrink-0 text-[13.5px] font-bold text-[#18c83a] transition hover:text-[#12a62f] active:scale-95"
              >
                {sheetSnap === 'expanded' ? 'Show map' : 'See all'}
              </button>
            </div>

            {/* Scrollable Activity Cards */}
            <div className="flex-1 overflow-y-auto px-4 pb-6">
              <ActivityCardGrid
                activities={filteredActivities}
                selectedSlug={selectedSlug}
                selectedDate={selectedDate}
                onPinClick={handleCardPinClick}
                onResetFilters={handleResetAllFilters}
              />
            </div>
          </section>
        </div>
      ) : (
        <SwipeDeck
          activities={filteredActivities}
          selectedDate={selectedDate}
          activeFilterCount={activeFilterCount}
          onOpenFilters={() => setFiltersOpen(true)}
          onResetFilters={handleResetAllFilters}
        />
      )}

      {/* Navigation Drawer */}
      <NavDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      {/* Filters Bottom Sheet */}
      <FiltersSheet
        open={filtersOpen}
        filters={sheetFilters}
        getMatchCount={getMatchCountForDraft}
        onApply={(next) => setSheetFilters(next)}
        onClose={() => setFiltersOpen(false)}
      />
    </div>
  );
}

export default DiscoverPage;
