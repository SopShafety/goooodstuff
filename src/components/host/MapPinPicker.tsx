import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { CategoryIcon } from '../CategoryIcon';
import type { ActivityCategory } from '../../types';

export interface NeighborhoodPreset {
  name: string;
  mapPos: { x: number; y: number };
}

export const BANGKOK_NEIGHBORHOODS: NeighborhoodPreset[] = [
  { name: 'Ari', mapPos: { x: 40, y: 36 } },
  { name: 'Phrom Phong', mapPos: { x: 56, y: 51 } },
  { name: 'Thonglor', mapPos: { x: 64, y: 65 } },
  { name: 'Sathorn', mapPos: { x: 47, y: 76 } },
  { name: 'Talad Noi', mapPos: { x: 35, y: 85 } },
  { name: 'Bang Krachao', mapPos: { x: 60, y: 27 } },
  { name: 'Saphan Khwai', mapPos: { x: 68, y: 21 } },
  { name: 'Phra Nakhon', mapPos: { x: 18, y: 74 } },
];

interface MapPinPickerProps {
  neighborhood: string;
  meetingPoint: string;
  meetingNote: string;
  mapPos: { x: number; y: number };
  category: ActivityCategory;
  meetingPointError?: string;
  onChangeNeighborhood: (neighborhood: string) => void;
  onChangeMeetingPoint: (meetingPoint: string) => void;
  onChangeMeetingNote: (meetingNote: string) => void;
  onChangeMapPos: (pos: { x: number; y: number }) => void;
}

function clampCoord(value: number): number {
  return Math.round(Math.max(8, Math.min(92, value)));
}

export function MapPinPicker({
  neighborhood,
  meetingPoint,
  meetingNote,
  mapPos,
  category,
  meetingPointError,
  onChangeNeighborhood,
  onChangeMeetingPoint,
  onChangeMeetingNote,
  onChangeMapPos,
}: MapPinPickerProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [isDraggingPin, setIsDraggingPin] = useState(false);

  const updatePinFromPointer = (clientX: number, clientY: number) => {
    const el = mapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const rawX = ((clientX - rect.left) / rect.width) * 100;
    const rawY = ((clientY - rect.top) / rect.height) * 100;
    onChangeMapPos({
      x: clampCoord(rawX),
      y: clampCoord(rawY),
    });
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingPin(true);
    updatePinFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDraggingPin) return;
    updatePinFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDraggingPin) return;
    setIsDraggingPin(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleSelectPreset = (preset: NeighborhoodPreset) => {
    onChangeNeighborhood(preset.name);
    onChangeMapPos(preset.mapPos);
  };

  return (
    <div className="space-y-4">
      {/* Quick Neighborhood Chips */}
      <div>
        <label className="block text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
          Neighborhood
        </label>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {BANGKOK_NEIGHBORHOODS.map((preset) => {
            const active =
              neighborhood.trim().toLowerCase() === preset.name.toLowerCase();
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                aria-pressed={active}
                className={`rounded-full border px-3 py-1.5 text-[12px] font-semibold transition active:scale-95 ${
                  active
                    ? 'border-ink bg-ink text-ink-foreground shadow-xs'
                    : 'border-border bg-card text-foreground hover:bg-secondary'
                }`}
              >
                {preset.name}
              </button>
            );
          })}
        </div>

        {/* Custom Neighborhood Input */}
        <input
          type="text"
          value={neighborhood}
          onChange={(e) => onChangeNeighborhood(e.target.value)}
          placeholder="Or type any Bangkok neighborhood..."
          aria-label="Neighborhood name"
          className="mt-2.5 w-full rounded-2xl border border-border bg-white px-4 py-3 text-[14px] font-medium text-foreground placeholder:text-muted-foreground/65 focus:border-ink focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
        />
      </div>

      {/* Meeting Point */}
      <div>
        <label
          htmlFor="host-meeting-point"
          className="block text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground"
        >
          Meeting point <span className="text-destructive">*</span>
        </label>
        <div className="relative mt-1.5">
          <MapPin
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            id="host-meeting-point"
            type="text"
            value={meetingPoint}
            onChange={(e) => onChangeMeetingPoint(e.target.value)}
            placeholder="e.g. Soi Ari 4, 2 min from BTS Ari"
            className={`w-full rounded-2xl border bg-white py-3 pl-10 pr-4 text-[14px] font-medium text-foreground placeholder:text-muted-foreground/65 focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground ${
              meetingPointError
                ? 'border-destructive focus:border-destructive'
                : 'border-border focus:border-ink'
            }`}
          />
        </div>
        {meetingPointError && (
          <p className="mt-1.5 text-[12px] font-semibold text-destructive">
            {meetingPointError}
          </p>
        )}

        <input
          type="text"
          value={meetingNote}
          onChange={(e) => onChangeMeetingNote(e.target.value)}
          placeholder="Arrival directions (optional — e.g. look for the green gate)"
          aria-label="Arrival directions"
          className="mt-2 w-full rounded-2xl border border-border bg-white px-4 py-2.5 text-[13px] text-foreground placeholder:text-muted-foreground/65 focus:border-ink focus:outline-none disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground"
        />
      </div>

      {/* Interactive Stylized Bangkok Map Picker */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
            Discover map pin
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
            <Navigation size={11} className="text-muted-foreground" />
            {Math.round(mapPos.x)}%, {Math.round(mapPos.y)}%
          </span>
        </div>

        <div
          ref={mapRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          role="application"
          aria-label="Bangkok map pin picker. Tap or drag to place your workshop pin."
          className="relative h-[240px] w-full cursor-crosshair select-none touch-none overflow-hidden rounded-3xl border border-border bg-[#f4f0e8] shadow-xs"
        >
          {/* Matches BangkokVectorMap.tsx top 0..72% visible pin stage (400 x 504 crop of 400 x 700) */}
          <svg
            viewBox="0 0 400 504"
            preserveAspectRatio="none"
            className="pointer-events-none h-full w-full"
            aria-hidden="true"
          >
            {/* Warm pastel cream base */}
            <rect width="400" height="504" fill="#f4f0e8" />

            {/* Soft sage green parks */}
            <rect x="0" y="96" width="112" height="82" rx="6" fill="#dff0d4" />
            <path
              d="M276 410 L398 388 L398 504 L268 504 Z"
              fill="#dff0d4"
            />
            <rect x="25" y="468" width="84" height="44" rx="8" fill="#dff0d4" />
            <path
              d="M312 126 L396 112 L396 178 L316 186 Z"
              fill="#e5f2dc"
              opacity="0.7"
            />

            {/* Secondary subtle neighborhood blocks */}
            <rect
              x="135"
              y="210"
              width="94"
              height="62"
              rx="4"
              fill="#ede8dd"
              opacity="0.65"
            />
            <rect
              x="242"
              y="294"
              width="102"
              height="70"
              rx="4"
              fill="#ede8dd"
              opacity="0.55"
            />
            <rect
              x="112"
              y="392"
              width="116"
              height="66"
              rx="4"
              fill="#ede8dd"
              opacity="0.5"
            />

            {/* Crisp white Bangkok arterial street grid */}
            <g stroke="#ffffff" strokeLinecap="round" fill="none">
              <line x1="68" y1="-20" x2="22" y2="720" strokeWidth="9" />
              <line x1="138" y1="-20" x2="96" y2="720" strokeWidth="6" />
              <line x1="214" y1="-20" x2="174" y2="720" strokeWidth="8.5" />
              <line x1="286" y1="-20" x2="248" y2="720" strokeWidth="5.5" />
              <line x1="358" y1="-20" x2="320" y2="720" strokeWidth="9.5" />

              <line x1="-20" y1="88" x2="420" y2="42" strokeWidth="5.5" />
              <line x1="-20" y1="168" x2="420" y2="112" strokeWidth="8.5" />
              <line x1="-20" y1="248" x2="420" y2="192" strokeWidth="6" />
              <line x1="-20" y1="336" x2="420" y2="278" strokeWidth="8.5" />
              <line x1="-20" y1="428" x2="420" y2="370" strokeWidth="5.5" />
              <line x1="-20" y1="512" x2="420" y2="454" strokeWidth="9" />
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

            {/* Flowing soft sky-blue Chao Phraya river */}
            <path
              d="M-12 246 C18 292, 34 360, 26 446 C22 478, 16 496, 12 516 L-16 516 Z"
              fill="#bfe0f7"
            />
            <path
              d="M-10 246 C20 294, 34 360, 26 446 C22 478, 16 496, 12 516"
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

          {/* Glowing Neon-Green Category Pin */}
          <div
            style={{
              left: `${mapPos.x}%`,
              top: `${mapPos.y}%`,
            }}
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-100 ease-out"
          >
            <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-brand text-brand-foreground shadow-[0_6px_18px_rgba(62,240,72,0.55)] ring-4 ring-brand/35">
              <span
                className="absolute inset-0 animate-ping rounded-full bg-brand/35"
                aria-hidden="true"
              />
              <CategoryIcon
                category={category}
                size={18}
                strokeWidth={2.1}
                className="relative z-10"
              />
            </div>
          </div>

          {/* Floating helper badge */}
          <div className="pointer-events-none absolute inset-x-3 bottom-2.5 z-10 flex items-center justify-between gap-2">
            <span className="rounded-full bg-ink/85 px-3 py-1 text-[11px] font-semibold text-white shadow-sm backdrop-blur-xs">
              Tap map to place your Discover pin
            </span>
            {neighborhood.trim() && (
              <span className="max-w-[120px] truncate rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-foreground shadow-sm">
                {neighborhood.trim()}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
