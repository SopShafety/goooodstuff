import { Link } from 'react-router-dom';
import { ArrowRight, Check, Compass, Store } from 'lucide-react';
import type { UserRole } from '../../types';

export interface RoleStepProps {
  role: UserRole;
  onSelectRole: (role: UserRole) => void;
  onContinue: () => void;
  showLoginLink?: boolean;
}

interface RoleOption {
  value: UserRole;
  title: string;
  description: string;
  highlights: string[];
  icon: typeof Compass;
}

const ROLE_OPTIONS: RoleOption[] = [
  {
    value: 'explorer',
    title: "I'm here to explore",
    description:
      'Discover hands-on workshops, socials, and local Bangkok experiences.',
    highlights: ['Tailored For You feed', 'Instant e-tickets'],
    icon: Compass,
  },
  {
    value: 'host',
    title: 'I want to host workshops',
    description:
      'List workshops on Discover, accept PromptPay, and manage guest lists.',
    highlights: ['Host Studio', 'PromptPay QR & check-ins'],
    icon: Store,
  },
];

export function RoleStep({
  role,
  onSelectRole,
  onContinue,
  showLoginLink = true,
}: RoleStepProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-6 pb-6 pt-3">
        <h1 className="gs-title text-[36px] leading-[1.03] text-foreground">
          How will you use Goooodstuff?
        </h1>
        <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">
          Choose your path to get a tailored setup.
        </p>

        <div
          role="radiogroup"
          aria-label="Choose your path"
          className="mt-7 space-y-3.5"
        >
          {ROLE_OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = role === option.value;

            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelectRole(option.value)}
                className={`group relative flex w-full cursor-pointer flex-col rounded-3xl border p-5 text-left transition-all duration-150 active:scale-[0.985] ${
                  active
                    ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-[0_12px_24px_-14px_rgba(18,19,24,0.45)]'
                    : 'border-border bg-white text-foreground shadow-2xs hover:border-[var(--ink)]/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-colors ${
                      active
                        ? 'bg-white/12 text-[var(--brand)]'
                        : 'border border-border bg-white text-foreground shadow-2xs group-hover:border-[var(--ink)]/30'
                    }`}
                  >
                    <Icon size={22} strokeWidth={2.1} aria-hidden="true" />
                  </div>

                  <span
                    aria-hidden="true"
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-all ${
                      active
                        ? 'scale-100 bg-[var(--brand)] text-[var(--brand-foreground)] shadow-xs'
                        : 'border border-border bg-white group-hover:border-[var(--ink)]/40'
                    }`}
                  >
                    {active && <Check size={14} strokeWidth={3} />}
                  </span>
                </div>

                <h2 className="mt-4 text-[17px] font-bold tracking-[-0.01em]">
                  {option.title}
                </h2>
                <p
                  className={`mt-1.5 text-[13.5px] leading-relaxed ${
                    active ? 'text-white/75' : 'text-muted-foreground'
                  }`}
                >
                  {option.description}
                </p>

                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {option.highlights.map((tag) => (
                    <span
                      key={tag}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-white/12 text-white/90'
                          : 'border border-border/80 bg-secondary/50 text-foreground/85'
                      }`}
                    >
                      {tag}
                    </span>
                  ))}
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
          <span>Continue</span>
          <ArrowRight size={17} strokeWidth={2.4} aria-hidden="true" />
        </button>

        {showLoginLink && (
          <p className="mt-3.5 text-center text-[13px] text-muted-foreground">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-bold text-foreground underline decoration-[var(--brand)] decoration-2 underline-offset-4 transition hover:opacity-80"
            >
              Log in
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
