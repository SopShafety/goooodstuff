import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  Compass,
  Heart,
  LogOut,
  MapPin,
  Menu,
  Sparkles,
  Star,
  Store,
  User,
} from 'lucide-react';
import {
  FAVORITE_NEIGHBORHOODS,
  useAppStore,
} from '../store/AppStoreContext';
import {
  ALL_CATEGORIES,
  formatPrice,
} from '../data/activities';
import { NavDrawer } from '../components/NavDrawer';
import { CategoryIcon } from '../components/CategoryIcon';
import type { Activity, ActivityCategory } from '../types';
import { createActivityNavState } from '../utils/navigation';

export default function ProfilePage() {
  const navigate = useNavigate();
  const {
    profile,
    bookings,
    savedSlugs,
    getActivity,
    toggleSave,
    updateProfile,
    signOut,
    showToast,
  } = useAppStore();

  const [drawerOpen, setDrawerOpen] = useState(false);

  const isHost = profile.role === 'host';
  const roleLabel = isHost ? 'Workshop Host' : 'Explorer';

  const upcomingCount = useMemo(
    () => bookings.filter((b) => b.status === 'upcoming').length,
    [bookings]
  );

  const completedCount = useMemo(
    () => bookings.filter((b) => b.status === 'completed').length,
    [bookings]
  );

  const savedActivities = useMemo(
    () =>
      savedSlugs
        .map((s) => getActivity(s))
        .filter((a): a is Activity => Boolean(a)),
    [savedSlugs, getActivity]
  );

  const handleToggleInterest = (category: ActivityCategory) => {
    const exists = profile.interests.includes(category);
    const nextInterests = exists
      ? profile.interests.filter((c) => c !== category)
      : [...profile.interests, category];

    updateProfile({ interests: nextInterests });
    showToast(
      exists
        ? `Removed ${category} from interests`
        : `Added ${category} to interests`
    );
  };

  const handleToggleArea = (area: string) => {
    const exists = profile.savedAreas.includes(area);
    const nextAreas = exists
      ? profile.savedAreas.filter((a) => a !== area)
      : [...profile.savedAreas, area];

    updateProfile({ savedAreas: nextAreas });
    showToast(
      exists
        ? `Removed ${area} from favorite areas`
        : `Added ${area} to favorite areas`
    );
  };

  const handleRemoveCustomCategory = (label: string) => {
    const current = profile.customCategories ?? [];
    const next = current.filter((item) => item !== label);
    updateProfile({ customCategories: next.length > 0 ? next : undefined });
    showToast(`Removed ${label} from interests`);
  };

  const customSavedAreas = useMemo(
    () =>
      profile.savedAreas.filter(
        (area) =>
          !FAVORITE_NEIGHBORHOODS.some(
            (preset) => preset.toLowerCase() === area.trim().toLowerCase()
          )
      ),
    [profile.savedAreas]
  );

  const handleSignOut = () => {
    signOut();
    navigate('/');
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      {/* Header */}
      <header className="relative flex shrink-0 items-center justify-center px-5 pb-3 pt-5">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open menu"
          className="absolute left-5 flex h-10 w-10 items-center justify-center rounded-full text-foreground transition hover:bg-secondary active:scale-95"
        >
          <Menu size={21} />
        </button>
        <h1 className="gs-title text-[26px] text-foreground">My Profile</h1>
      </header>

      {/* Scrollable body */}
      <div className="flex-1 space-y-6 overflow-y-auto px-5 pb-10 pt-3">
        {/* Identity block matching prototype */}
        <section className="flex flex-col items-center text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-secondary text-foreground">
            <User size={30} strokeWidth={1.9} />
          </div>
          <h2 className="gs-title mt-4 text-[32px] leading-none text-foreground">
            {profile.name}
          </h2>
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-[11.5px] font-bold text-foreground">
            {isHost ? (
              <Store size={12} strokeWidth={2.2} className="text-[#16a34a]" aria-hidden="true" />
            ) : (
              <Compass size={12} strokeWidth={2.2} className="text-[#16a34a]" aria-hidden="true" />
            )}
            <span>{roleLabel}</span>
          </div>
          <p className="mt-1.5 text-[13px] font-medium text-muted-foreground">
            {profile.tagline}
          </p>
          {profile.contact && (
            <p className="mt-0.5 text-[12px] font-medium text-muted-foreground/85">
              {profile.contact}
            </p>
          )}

          {/* Compact stats */}
          <div className="mt-5 grid w-full grid-cols-3 gap-2.5">
            <Link
              to="/bookings"
              className="rounded-2xl border border-border bg-card px-3 py-3 text-center transition hover:bg-secondary/60"
            >
              <p className="text-[20px] font-bold tabular-nums text-foreground">
                {upcomingCount}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Upcoming
              </p>
            </Link>

            <div className="rounded-2xl border border-border bg-card px-3 py-3 text-center">
              <p className="text-[20px] font-bold tabular-nums text-foreground">
                {savedActivities.length}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Saved
              </p>
            </div>

            <Link
              to="/bookings"
              className="rounded-2xl border border-border bg-card px-3 py-3 text-center transition hover:bg-secondary/60"
            >
              <p className="text-[20px] font-bold tabular-nums text-foreground">
                {completedCount}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Completed
              </p>
            </Link>
          </div>
        </section>

        {/* Your Interests */}
        <section aria-label="Your Interests">
          <div className="flex items-baseline justify-between">
            <h3 className="text-[15px] font-bold text-foreground">
              Your Interests
            </h3>
            <span className="text-xs font-medium text-muted-foreground">
              Tap to personalize
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {ALL_CATEGORIES.map((category) => {
              const selected = profile.interests.includes(category);
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => handleToggleInterest(category)}
                  aria-pressed={selected}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[13px] font-semibold transition active:scale-95 ${
                    selected
                      ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                      : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
                  }`}
                >
                  <CategoryIcon
                    category={category}
                    size={14}
                    className={
                      selected ? 'text-[var(--brand)]' : 'text-muted-foreground'
                    }
                  />
                  <span>{category}</span>
                </button>
              );
            })}

            {(profile.customCategories ?? []).map((customLabel) => (
              <button
                key={`custom-${customLabel}`}
                type="button"
                onClick={() => handleRemoveCustomCategory(customLabel)}
                aria-pressed={true}
                title="Tap to remove"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ink)] bg-[var(--ink)] px-4 py-2 text-[13px] font-semibold text-[var(--ink-foreground)] shadow-xs transition active:scale-95"
              >
                <Sparkles
                  size={13}
                  strokeWidth={2.2}
                  className="text-[var(--brand)]"
                  aria-hidden="true"
                />
                <span>{customLabel}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Favorite Neighborhoods */}
        <section aria-label="Favorite Neighborhoods">
          <div className="flex items-baseline justify-between">
            <h3 className="text-[15px] font-bold text-foreground">
              Favorite Neighborhoods
            </h3>
            <span className="text-xs font-medium text-muted-foreground">
              Boosts For You picks
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {FAVORITE_NEIGHBORHOODS.map((area) => {
              const selected = profile.savedAreas.includes(area);
              return (
                <button
                  key={area}
                  type="button"
                  onClick={() => handleToggleArea(area)}
                  aria-pressed={selected}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-semibold transition active:scale-95 ${
                    selected
                      ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--ink-foreground)] shadow-xs'
                      : 'border-border bg-white text-foreground hover:border-[var(--ink)]/40'
                  }`}
                >
                  <MapPin
                    size={13}
                    strokeWidth={2.2}
                    className={
                      selected ? 'text-[var(--brand)]' : 'text-muted-foreground'
                    }
                    aria-hidden="true"
                  />
                  <span>{area}</span>
                </button>
              );
            })}

            {customSavedAreas.map((area) => (
              <button
                key={`custom-area-${area}`}
                type="button"
                onClick={() => handleToggleArea(area)}
                aria-pressed={true}
                title="Tap to remove"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ink)] bg-[var(--ink)] px-3.5 py-2 text-[13px] font-semibold text-[var(--ink-foreground)] shadow-xs transition active:scale-95"
              >
                <MapPin
                  size={13}
                  strokeWidth={2.2}
                  className="text-[var(--brand)]"
                  aria-hidden="true"
                />
                <span>{area}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Saved Activities */}
        <section aria-label="Saved Activities">
          <div className="flex items-baseline justify-between">
            <h3 className="text-[15px] font-bold text-foreground">
              Saved Activities
            </h3>
            {savedActivities.length > 0 && (
              <span className="text-xs font-semibold text-muted-foreground">
                {savedActivities.length} saved
              </span>
            )}
          </div>

          {savedActivities.length === 0 ? (
            <div className="mt-3 rounded-3xl border border-dashed border-border bg-secondary/40 px-5 py-7 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-card text-muted-foreground shadow-2xs">
                <Heart size={19} />
              </div>
              <p className="mt-3 text-[15px] font-bold text-foreground">
                No saved activities yet
              </p>
              <p className="mt-1 text-[13px] text-muted-foreground">
                Tap the heart on any experience to keep it handy for the weekend.
              </p>
              <Link
                to="/discover"
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-bold uppercase tracking-wider text-ink-foreground transition hover:opacity-90"
              >
                <Compass size={14} aria-hidden="true" />
                Explore Discover
              </Link>
            </div>
          ) : (
            <div className="mt-3 space-y-2.5">
              {savedActivities.map((activity) => (
                <Link
                  key={activity.slug}
                  to={`/activity/${activity.slug}`}
                  state={createActivityNavState('/profile')}
                  className="flex items-center gap-3.5 rounded-3xl border border-border bg-card p-3 transition hover:bg-secondary/50 active:scale-[0.99]"
                >
                  <img
                    src={activity.images[0]?.url}
                    alt={activity.title}
                    className="h-16 w-16 shrink-0 rounded-2xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <h4 className="truncate text-[15px] font-bold text-foreground">
                      {activity.title}
                    </h4>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-muted-foreground">
                      <span className="inline-flex items-center gap-0.5 font-semibold text-foreground">
                        <Star
                          size={11}
                          className="fill-[#22c55e] text-[#22c55e]"
                          aria-hidden="true"
                        />
                        {activity.rating.toFixed(1)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{activity.neighborhood}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activity.durationLabel}</span>
                    </p>
                    <p className="mt-1 text-[13px] font-bold text-foreground">
                      {formatPrice(activity.price)}{' '}
                      <span className="text-[11px] font-medium text-muted-foreground">
                        / person
                      </span>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Remove ${activity.title} from saved`}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleSave(activity.slug);
                        showToast('Removed from saved');
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-foreground transition hover:bg-border/70 active:scale-95"
                    >
                      <Heart
                        size={16}
                        className="fill-brand text-brand"
                      />
                    </button>
                    <ChevronRight
                      size={16}
                      className="text-muted-foreground"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Sign out / Re-try auth shortcut */}
        <section className="border-t border-border pt-5">
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-border bg-secondary/50 px-4 py-3.5 text-[13px] font-semibold text-foreground transition hover:bg-secondary active:scale-[0.99]"
          >
            <LogOut size={15} strokeWidth={2.1} aria-hidden="true" />
            <span>Sign out · Try Sign Up / Log In</span>
          </button>
        </section>
      </div>

      <NavDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  );
}
