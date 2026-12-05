import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import {
  Minus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  ALL_CATEGORIES,
  formatPrice,
} from '../../data/activities';
import { CategoryIcon } from '../CategoryIcon';
import type { Activity, ActivityCategory } from '../../types';

interface BangkokVectorMapProps {
  activities: Activity[];
  selectedSlug: string | null;
  selectedCategories: ActivityCategory[];
  activeFilterCount: number;
  sheetHeightPx: number;
  onSelectActivity: (slug: string | null) => void;
  onOpenActivity: (slug: string) => void;
  onToggleCategory: (category: ActivityCategory) => void;
  onClearCategories: () => void;
  onOpenFilters: () => void;
}

const MIN_SCALE = 0.85;
const MAX_SCALE = 2.2;

export function BangkokVectorMap({
  activities,
  selectedSlug,
  selectedCategories,
  activeFilterCount,
  sheetHeightPx,
  onSelectActivity,
  onOpenActivity,
  onToggleCategory,
  onClearCategories,
  onOpenFilters,
}: BangkokVectorMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    moved: false,
  });

  const clampOffset = useCallback(
    (nextX: number, nextY: number, currentScale: number) => {
      const maxPanX = 140 * currentScale;
      const maxPanY = 160 * currentScale;
      return {
        x: Math.max(-maxPanX, Math.min(maxPanX, nextX)),
        y: Math.max(-maxPanY, Math.min(maxPanY, nextY)),
      };
    },
    []
  );

  // Gently pan toward selected pin when selected from outside (e.g., card pin button)
  useEffect(() => {
    if (!selectedSlug || !containerRef.current) return;
    const target = activities.find((a) => a.slug === selectedSlug);
    if (!target) return;

    const rect = containerRef.current.getBoundingClientRect();
    const visibleHeight = Math.max(220, rect.height - sheetHeightPx);
    const pinYRatio = (target.mapPos.y * 0.72) / 100;
    const pinXRatio = target.mapPos.x / 100;

    const targetCenterX = rect.width * 0.5;
    const targetCenterY = visibleHeight * 0.52;
    const currentPinX = rect.width * pinXRatio;
    const currentPinY = rect.height * pinYRatio;

    const nextScale = Math.max(scale, 1.08);
    const rawX = (targetCenterX - currentPinX) * 0.55;
    const rawY = (targetCenterY - currentPinY) * 0.55;

    setScale(nextScale);
    setOffset(clampOffset(rawX, rawY, nextScale));
    // Only re-center when selectedSlug changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSlug]);

  const handleZoom = (delta: number) => {
    setScale((prev) => {
      const next = Math.max(MIN_SCALE, Math.min(MAX_SCALE, +(prev + delta).toFixed(2)));
      setOffset((off) => clampOffset(off.x, off.y, next));
      return next;
    });
  };

  const handleResetView = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) < 2) return;
    e.preventDefault();
    const step = e.deltaY > 0 ? -0.14 : 0.14;
    handleZoom(step);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;

    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.hypot(dx, dy) > 4) {
      drag.moved = true;
    }
    setOffset(clampOffset(drag.originX + dx, drag.originY + dy, scale));
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    const wasClick = !drag.moved;
    drag.active = false;
    setIsDragging(false);

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (wasClick) {
      onSelectActivity(null);
    }
  };

  const allCategoriesActive = selectedCategories.length === 0;
  const zoomBottomPx = Math.max(sheetHeightPx + 14, 134);

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      className={`relative mx-3 h-full overflow-hidden rounded-t-[26px] bg-[#f4f0e8] select-none touch-none ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
      aria-label="Interactive Bangkok activity map"
    >
      {/* Floating Category Filter Bar + Filters Button */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-center gap-2">
        <div className="no-scrollbar pointer-events-auto flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5 pr-1">
          <button
            type="button"
            onClick={onClearCategories}
            aria-pressed={allCategoriesActive}
            className={`h-10 shrink-0 rounded-full border px-4 text-xs font-bold shadow-sm transition active:scale-95 ${
              allCategoriesActive
                ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                : 'border-border/80 bg-white/95 text-foreground hover:bg-white'
            }`}
          >
            All
          </button>

          {ALL_CATEGORIES.map((category) => {
            const active = selectedCategories.includes(category);
            return (
              <button
                key={category}
                type="button"
                onClick={() => onToggleCategory(category)}
                aria-label={category}
                aria-pressed={active}
                title={category}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border shadow-sm transition active:scale-95 ${
                  active
                    ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--brand)] ring-2 ring-[var(--brand)]/45'
                    : 'border-border/80 bg-white/95 text-foreground hover:bg-white'
                }`}
              >
                <CategoryIcon category={category} size={17} strokeWidth={1.9} />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenFilters}
          aria-label={
            activeFilterCount > 0
              ? `Open filters (${activeFilterCount} active)`
              : 'Open filters'
          }
          className="pointer-events-auto relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border/80 bg-white text-foreground shadow-md transition hover:bg-secondary active:scale-95"
        >
          <SlidersHorizontal size={17} strokeWidth={2} />
          {activeFilterCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--brand)] px-1 text-[10px] font-extrabold text-[var(--brand-foreground)] shadow-sm">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Interactive Pannable / Zoomable Map Stage */}
      <div
        className={`relative h-full w-full origin-center ${
          isDragging ? '' : 'transition-transform duration-300 ease-out'
        }`}
        style={{
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
        }}
      >
        {/* Stylized Bangkok Vector SVG */}
        <svg
          viewBox="0 0 400 700"
          preserveAspectRatio="none"
          className="h-full w-full"
          aria-hidden="true"
        >
          {/* Warm pastel cream base */}
          <rect width="400" height="700" fill="#f4f0e8" />

          {/* Soft sage green parks */}
          <rect x="0" y="96" width="112" height="82" rx="6" fill="#dff0d4" />
          <path
            d="M276 410 L398 388 L398 515 L268 518 Z"
            fill="#dff0d4"
          />
          <rect x="25" y="486" width="84" height="58" rx="8" fill="#dff0d4" />
          <path
            d="M312 126 L396 112 L396 178 L316 186 Z"
            fill="#e5f2dc"
            opacity="0.7"
          />

          {/* Secondary subtle neighborhood blocks */}
          <rect x="135" y="210" width="94" height="62" rx="4" fill="#ede8dd" opacity="0.65" />
          <rect x="242" y="294" width="102" height="70" rx="4" fill="#ede8dd" opacity="0.55" />
          <rect x="112" y="392" width="116" height="66" rx="4" fill="#ede8dd" opacity="0.5" />

          {/* Crisp white Bangkok arterial street grid */}
          <g stroke="#ffffff" strokeLinecap="round" fill="none">
            {/* Vertical / North-South slightly tilted avenues */}
            <line x1="68" y1="-20" x2="22" y2="720" strokeWidth="9" />
            <line x1="138" y1="-20" x2="96" y2="720" strokeWidth="6" />
            <line x1="214" y1="-20" x2="174" y2="720" strokeWidth="8.5" />
            <line x1="286" y1="-20" x2="248" y2="720" strokeWidth="5.5" />
            <line x1="358" y1="-20" x2="320" y2="720" strokeWidth="9.5" />

            {/* Horizontal / East-West slightly angled cross streets */}
            <line x1="-20" y1="88" x2="420" y2="42" strokeWidth="5.5" />
            <line x1="-20" y1="168" x2="420" y2="112" strokeWidth="8.5" />
            <line x1="-20" y1="248" x2="420" y2="192" strokeWidth="6" />
            <line x1="-20" y1="336" x2="420" y2="278" strokeWidth="8.5" />
            <line x1="-20" y1="428" x2="420" y2="370" strokeWidth="5.5" />
            <line x1="-20" y1="512" x2="420" y2="454" strokeWidth="9" />
            <line x1="-20" y1="598" x2="420" y2="540" strokeWidth="6.5" />
          </g>

          {/* Subtle curved BTS/MRT transit line */}
          <path
            d="M-10 380 Q195 318 410 398"
            fill="none"
            stroke="#5c9d9c"
            strokeWidth="2.6"
            strokeLinecap="round"
            opacity="0.88"
          />

          {/* Flowing soft sky-blue Chao Phraya river along left & bottom edge */}
          <path
            d="M-12 246 C18 292, 34 360, 26 446 C18 522, 6 588, 12 710 L-16 710 Z"
            fill="#bfe0f7"
          />
          <path
            d="M274 710 C318 634, 356 544, 412 486 L412 710 Z"
            fill="#bfe0f7"
            opacity="0.9"
          />
          <path
            d="M-10 246 C20 294, 34 360, 26 446 C18 522, 6 588, 12 710"
            fill="none"
            stroke="#a5d2f2"
            strokeWidth="2"
          />

          {/* District labels */}
          <g
            fill="#66655f"
            fontFamily="var(--font-sans)"
            fontWeight="700"
            fontSize="9.5"
            letterSpacing="1.6"
          >
            <text x="242" y="106">SAPHAN KHWAI</text>
            <text x="160" y="192">ARI</text>
            <text x="236" y="276">PHROM PHONG</text>
            <text x="282" y="348">THONGLOR</text>
            <text x="20" y="388">PHRA NAKHON</text>
            <text x="208" y="420">SATHORN</text>
            <text x="220" y="484">TALAD NOI</text>
          </g>
        </svg>

        {/* Activity Pins Layer (aligned to visible map canvas 0..72% height so all 6 pins show above default sheet) */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[72%]">
          {activities.map((activity) => {
            const isSelected = selectedSlug === activity.slug;
            return (
              <div
                key={activity.slug}
                style={{
                  left: `${activity.mapPos.x}%`,
                  top: `${activity.mapPos.y}%`,
                }}
                className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 ${
                  isSelected ? 'z-30' : 'z-10'
                }`}
              >
                {/* Floating tooltip for selected pin */}
                {isSelected && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenActivity(activity.slug);
                    }}
                    style={{
                      transform: `translateX(-50%) scale(${1 / scale})`,
                    }}
                    className="absolute bottom-full left-1/2 mb-2.5 flex origin-bottom items-center gap-2 whitespace-nowrap rounded-full bg-[var(--ink)] px-3 py-1.5 text-left text-xs font-semibold text-white shadow-xl ring-2 ring-[var(--brand)]/50 transition hover:opacity-95"
                  >
                    <span className="max-w-[148px] truncate">{activity.title}</span>
                    <span className="rounded-full bg-[var(--brand)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--brand-foreground)]">
                      {formatPrice(activity.price)}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectActivity(isSelected ? null : activity.slug);
                  }}
                  aria-label={`${activity.title} in ${activity.neighborhood}, ${formatPrice(activity.price)}`}
                  aria-pressed={isSelected}
                  style={{
                    transform: `scale(${1 / Math.sqrt(scale)})`,
                  }}
                  className={`relative flex h-10 w-10 items-center justify-center rounded-full transition-all duration-200 active:scale-95 ${
                    isSelected
                      ? 'scale-110 bg-[var(--brand)] text-[var(--brand-foreground)] shadow-[0_6px_18px_rgba(62,240,72,0.5)] ring-4 ring-[var(--brand)]/35'
                      : 'bg-[var(--ink)] text-white shadow-[0_4px_12px_rgba(18,19,24,0.3)] hover:scale-105'
                  }`}
                >
                  {isSelected && (
                    <span
                      className="pointer-events-none absolute inset-0 animate-ping rounded-full bg-[var(--brand)]/35"
                      aria-hidden="true"
                    />
                  )}
                  <CategoryIcon
                    category={activity.category}
                    size={17}
                    strokeWidth={2}
                    className="relative z-10"
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Subtle Map Zoom Controls */}
      <div
        style={{ bottom: `${zoomBottomPx}px` }}
        className="pointer-events-auto absolute right-3 z-20 flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-white/92 shadow-md backdrop-blur-xs transition-[bottom] duration-200"
      >
        <button
          type="button"
          onClick={() => handleZoom(0.25)}
          aria-label="Zoom in map"
          disabled={scale >= MAX_SCALE}
          className="flex h-8 w-8 items-center justify-center text-foreground transition hover:bg-secondary disabled:opacity-40"
        >
          <Plus size={15} strokeWidth={2.2} />
        </button>
        <div className="h-px bg-border/70" />
        <button
          type="button"
          onClick={() => handleZoom(-0.25)}
          aria-label="Zoom out map"
          disabled={scale <= MIN_SCALE}
          className="flex h-8 w-8 items-center justify-center text-foreground transition hover:bg-secondary disabled:opacity-40"
        >
          <Minus size={15} strokeWidth={2.2} />
        </button>
        {(scale !== 1 || offset.x !== 0 || offset.y !== 0) && (
          <>
            <div className="h-px bg-border/70" />
            <button
              type="button"
              onClick={handleResetView}
              aria-label="Reset map view"
              className="flex h-8 w-8 items-center justify-center text-foreground transition hover:bg-secondary"
            >
              <RotateCcw size={13} strokeWidth={2.2} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
