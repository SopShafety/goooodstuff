import { ArrowRight, Check } from 'lucide-react';
import { ALL_CATEGORIES } from '../../data/activities';
import { CategoryIcon } from '../CategoryIcon';
import type { ActivityCategory } from '../../types';

export interface InterestsStepProps {
  selectedInterests: ActivityCategory[];
  onToggleInterest: (category: ActivityCategory) => void;
  onContinue: () => void;
}

const CATEGORY_VIBE_HINTS: Record<ActivityCategory, string> = {
  Craft: 'Pottery & making',
  Food: 'Cooking & tastings',
  Culture: 'Heritage & walks',
  Wellness: 'Yoga & movement',
  Outdoor: 'Kayaks & nature',
  Social: 'Wine & meetups',
};

export function InterestsStep({
  selectedInterests,
  onToggleInterest,
  onContinue,
}: InterestsStepProps) {
  const count = selectedInterests.length;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-6 pb-6 pt-3">
        <h1 className="gs-title text-[36px] leading-[1.03] text-foreground">
          What sparks your curiosity?
        </h1>
        <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">
          Pick as many as you like — we&apos;ll tailor Discover for you.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3">
          {ALL_CATEGORIES.map((category) => {
            const selected = selectedInterests.includes(category);
            return (
              <button
                key={category}
                type="button"
                aria-pressed={selected}
                onClick={() => onToggleInterest(category)}
                className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition-all duration-150 active:scale-[0.97] ${
                  selected
                    ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-[0_12px_24px_-14px_rgba(18,19,24,0.45)]'
                    : 'border-border/80 bg-secondary/70 text-foreground hover:bg-secondary'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                      selected
                        ? 'bg-white/12 text-[var(--brand)]'
                        : 'bg-card text-foreground shadow-2xs'
                    }`}
                  >
                    <CategoryIcon category={category} size={18} strokeWidth={2.1} />
                  </div>

                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 items-center justify-center rounded-full transition-all ${
                      selected
                        ? 'bg-[var(--brand)] text-[var(--brand-foreground)]'
                        : 'border border-border bg-card/80'
                    }`}
                  >
                    {selected && <Check size={12} strokeWidth={3} />}
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-[15px] font-bold leading-tight">
                    {category}
                  </p>
                  <p
                    className={`mt-1 text-[12px] leading-snug ${
                      selected ? 'text-white/70' : 'text-muted-foreground'
                    }`}
                  >
                    {CATEGORY_VIBE_HINTS[category]}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sticky bottom CTA */}
      <div className="shrink-0 border-t border-border/60 bg-background/95 px-6 pb-7 pt-4 backdrop-blur-sm">
        <button
          type="button"
          onClick={onContinue}
          className="gs-btn w-full bg-[var(--brand)] text-[var(--brand-foreground)] shadow-[0_6px_20px_-6px_rgba(62,240,72,0.55)] hover:opacity-95"
        >
          <span>
            {count > 0 ? `Continue (${count} selected)` : 'Continue'}
          </span>
          <ArrowRight size={17} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
