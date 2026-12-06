import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  BadgeCheck,
  CalendarDays,
  ChevronRight,
  Clock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { formatDateShort, formatPrice } from '../data/activities';
import { isSupabaseConfigured } from '../lib/supabase';
import { fetchPublishedListingBySlug } from '../services/listingsService';
import {
  fetchListingReviews,
  getReviewEligibility,
  submitListingReview,
  toActivityReview,
} from '../services/reviewsService';
import { useAppStore } from '../store/AppStoreContext';
import { useAuth } from '../store/AuthContext';
import { PhotoCarousel } from '../components/activity/PhotoCarousel';
import { AboutActivitySheet } from '../components/activity/AboutActivitySheet';
import { ReviewsList } from '../components/activity/ReviewsList';
import {
  CategoryIcon,
  getActivityCategoryLabel,
} from '../components/CategoryIcon';
import type { ActivityReview, Listing } from '../types';
import {
  createActivityNavState,
  getActivityOrigin,
  getListingPath,
} from '../utils/navigation';

type DetailTab = 'detail' | 'review';

export default function ActivityDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    getActivity,
    listingsLoading,
    refreshPublicListings,
    isSaved,
    toggleSave,
    showToast,
  } = useAppStore();
  const { user } = useAuth();
  const origin = getActivityOrigin(location.state);

  const [activeTab, setActiveTab] = useState<DetailTab>(() => {
    const params = new URLSearchParams(location.search);
    return params.get('tab') === 'review' ? 'review' : 'detail';
  });
  const [aboutOpen, setAboutOpen] = useState(false);
  const [directListing, setDirectListing] = useState<Listing | null>(null);
  const [directLoading, setDirectLoading] = useState(false);
  const [liveReviews, setLiveReviews] = useState<ActivityReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [canSubmitReview, setCanSubmitReview] = useState(false);
  const [hasReviewed, setHasReviewed] = useState(false);
  const [ratingOverride, setRatingOverride] = useState<{
    listingId: string;
    rating: number;
    reviewCount: number;
  } | null>(null);

  const cachedActivity = getActivity(slug);
  const activity = cachedActivity ?? directListing ?? undefined;
  const activityId = activity?.id;
  const activitySlug = activity?.slug;

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('tab') === 'review') {
      setActiveTab('review');
    }
  }, [location.search]);

  useEffect(() => {
    if (!isSupabaseConfigured || !slug || cachedActivity) {
      setDirectListing(null);
      setDirectLoading(false);
      return;
    }

    let cancelled = false;
    setDirectLoading(true);

    void fetchPublishedListingBySlug(slug).then(({ listing }) => {
      if (cancelled) return;
      setDirectListing(listing);
      setDirectLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [slug, cachedActivity]);

  // Load real verified reviews from Postgres whenever Supabase is configured
  useEffect(() => {
    if (!isSupabaseConfigured || !activityId) {
      setLiveReviews([]);
      setReviewsLoading(false);
      return;
    }

    let cancelled = false;
    setReviewsLoading(true);

    void fetchListingReviews(activityId).then(({ reviews }) => {
      if (cancelled) return;
      setLiveReviews(reviews.map(toActivityReview));
      setReviewsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [activityId]);

  // Check whether the current signed-in Guest is eligible to review this Listing
  useEffect(() => {
    if (!isSupabaseConfigured || !activityId || !user?.id) {
      setCanSubmitReview(false);
      setHasReviewed(false);
      return;
    }

    let cancelled = false;

    void getReviewEligibility(activityId).then(({ eligibility }) => {
      if (cancelled) return;
      setCanSubmitReview(eligibility.canSubmit);
      setHasReviewed(eligibility.hasReviewed);
    });

    return () => {
      cancelled = true;
    };
  }, [activityId, user?.id]);

  const handleSubmitReview = useCallback(
    async (
      rating: number,
      comment: string
    ): Promise<{ error: string | null }> => {
      if (!isSupabaseConfigured || !activityId || !activitySlug) {
        return { error: 'Reviews are not available right now.' };
      }

      const { review, error } = await submitListingReview(
        activityId,
        rating,
        comment
      );

      if (error || !review) {
        const msg = error ?? 'Could not submit your review. Please try again.';
        showToast(msg);
        return { error: msg };
      }

      setCanSubmitReview(false);
      setHasReviewed(true);

      const [reviewsRes, listingRes] = await Promise.all([
        fetchListingReviews(activityId),
        fetchPublishedListingBySlug(activitySlug),
      ]);

      if (!reviewsRes.error) {
        setLiveReviews(reviewsRes.reviews.map(toActivityReview));
      } else {
        setLiveReviews((prev) => [toActivityReview(review), ...prev]);
      }

      if (listingRes.listing) {
        setRatingOverride({
          listingId: activityId,
          rating: listingRes.listing.rating,
          reviewCount: listingRes.listing.reviewCount,
        });
        if (!cachedActivity) {
          setDirectListing(listingRes.listing);
        }
      } else if (!reviewsRes.error && reviewsRes.reviews.length > 0) {
        const count = reviewsRes.reviews.length;
        const avg =
          reviewsRes.reviews.reduce((sum, item) => sum + item.rating, 0) /
          count;
        setRatingOverride({
          listingId: activityId,
          rating: Number(avg.toFixed(2)),
          reviewCount: count,
        });
      }

      void refreshPublicListings();
      showToast('Thank you for your review!');
      return { error: null };
    },
    [
      activityId,
      activitySlug,
      cachedActivity,
      refreshPublicListings,
      showToast,
    ]
  );

  if (!activity && (listingsLoading || directLoading)) {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-background">
        <div className="aspect-[4/3] w-full animate-pulse bg-border/60" />
        <div className="space-y-4 px-5 py-6">
          <div className="h-8 w-3/4 animate-pulse rounded-xl bg-border/60" />
          <div className="h-4 w-1/2 animate-pulse rounded-lg bg-border/50" />
          <div className="grid grid-cols-3 gap-2.5 pt-2">
            <div className="h-20 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-20 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-20 animate-pulse rounded-2xl bg-secondary" />
          </div>
        </div>
      </div>
    );
  }

  if (!activity) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary text-foreground">
          <Sparkles size={26} />
        </div>
        <h1 className="gs-title mt-5 text-3xl text-foreground">
          Listing not found
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This listing may be paused, moved, or no longer available. Explore
          what&apos;s on in Bangkok right now.
        </p>
        <Link
          to="/discover"
          className="gs-btn mt-6 w-full max-w-[260px] bg-brand px-6 text-brand-foreground"
        >
          Back to Discover
        </Link>
      </div>
    );
  }

  const saved = isSaved(activity.slug);
  const upcomingSessions = activity.sessions ?? [];
  const bookPath = getListingPath(activity.slug, 'book');
  const displayedRating =
    ratingOverride && ratingOverride.listingId === activity.id
      ? ratingOverride.rating
      : activity.rating;
  const displayedReviewCount =
    ratingOverride && ratingOverride.listingId === activity.id
      ? ratingOverride.reviewCount
      : activity.reviewCount;
  const displayedReviews = isSupabaseConfigured
    ? liveReviews
    : activity.reviews;

  const handleBack = () => {
    navigate(origin, { replace: true });
  };

  const handleToggleSave = () => {
    const willSave = !saved;
    toggleSave(activity.slug);
    showToast(willSave ? 'Saved to your favorites' : 'Removed from saved');
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      showToast('Link copied to clipboard');
    } catch {
      showToast('Link copied to clipboard');
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      {/* Main scrollable content */}
      <div className="flex-1 overflow-y-auto">
        <PhotoCarousel
          images={activity.images}
          title={activity.title}
          isSaved={saved}
          onBack={handleBack}
          onToggleSave={handleToggleSave}
          onShare={handleShare}
        />

        {/* Overlapping rounded content sheet */}
        <div className="relative z-10 -mt-5 rounded-t-[26px] bg-background px-5 pb-8 pt-5">
          {/* Segmented Detail / Review switch */}
          <div className="flex items-center justify-between gap-3">
            <div
              className="inline-flex items-center rounded-full border border-border bg-background p-1"
              role="tablist"
              aria-label="Listing sections"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'detail'}
                onClick={() => setActiveTab('detail')}
                className={`rounded-full px-5 py-2 text-[14px] font-semibold transition ${
                  activeTab === 'detail'
                    ? 'bg-ink text-ink-foreground'
                    : 'text-foreground hover:text-foreground/80'
                }`}
              >
                Detail
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'review'}
                onClick={() => setActiveTab('review')}
                className={`rounded-full px-5 py-2 text-[14px] font-semibold transition ${
                  activeTab === 'review'
                    ? 'bg-ink text-ink-foreground'
                    : 'text-foreground hover:text-foreground/80'
                }`}
              >
                Review
              </button>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-foreground">
              <CategoryIcon category={activity.category} size={13} />
              {getActivityCategoryLabel(activity)}
            </span>
          </div>

          {activeTab === 'detail' ? (
            <div className="mt-5 space-y-5">
              {/* Title + Rating + Price */}
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <h1 className="gs-title text-[30px] leading-[1.06] text-foreground">
                    {activity.title}
                  </h1>
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-medium text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-bold text-foreground">
                      <Star
                        size={14}
                        className="fill-[#22c55e] text-[#22c55e]"
                        aria-hidden="true"
                      />
                      {displayedRating > 0 && displayedReviewCount > 0
                        ? displayedRating.toFixed(1)
                        : 'New'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activity.neighborhood}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activity.durationLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activity.level ?? 'All levels'}</span>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p className="text-[22px] font-bold leading-tight text-foreground">
                    {formatPrice(activity.price)}
                  </p>
                  <p className="text-xs font-medium text-muted-foreground">
                    per person
                  </p>
                </div>
              </div>

              {/* Short description */}
              <p className="text-[15px] leading-relaxed text-foreground/85">
                {activity.tagline}
              </p>

              {/* 3 rounded metric cards */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-secondary px-3 py-3">
                  <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <MapPin size={12} aria-hidden="true" />
                    <span>Meet at</span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[13px] font-semibold leading-snug text-foreground">
                    {activity.meetingPoint}
                  </p>
                </div>

                <div className="rounded-2xl bg-secondary px-3 py-3">
                  <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <Clock size={12} aria-hidden="true" />
                    <span>Duration</span>
                  </div>
                  <p className="mt-1.5 text-[13px] font-semibold leading-snug text-foreground">
                    {activity.durationLabel}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {activity.timeOfDay}
                  </p>
                </div>

                <div className="rounded-2xl bg-secondary px-3 py-3">
                  <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <Users size={12} aria-hidden="true" />
                    <span>Group</span>
                  </div>
                  <p className="mt-1.5 text-[13px] font-semibold leading-snug text-foreground">
                    {activity.groupSizeLabel}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Small group
                  </p>
                </div>
              </div>

              {/* Upcoming Sessions with Live Availability */}
              {upcomingSessions.length > 0 && (
                <section
                  aria-label="Upcoming sessions"
                  className="rounded-2xl border border-border bg-card p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <CalendarDays
                        size={15}
                        className="text-foreground"
                        aria-hidden="true"
                      />
                      <h2 className="text-[14px] font-bold text-foreground">
                        Upcoming sessions
                      </h2>
                    </div>
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      Bangkok time (ICT)
                    </span>
                  </div>

                  <div className="mt-3 space-y-2">
                    {upcomingSessions.slice(0, 4).map((session) => {
                      const isFull =
                        session.status === 'full' ||
                        session.remainingSeats <= 0;
                      const sessionBookUrl = `${bookPath}?date=${encodeURIComponent(
                        session.dateIso
                      )}&time=${encodeURIComponent(session.startTime)}`;

                      return isFull ? (
                        <div
                          key={session.id}
                          className="flex items-center justify-between gap-3 rounded-xl bg-secondary/70 px-3.5 py-2.5 opacity-70"
                        >
                          <div>
                            <p className="text-[13px] font-bold text-foreground">
                              {formatDateShort(session.dateIso)}
                            </p>
                            <p className="text-[12px] text-muted-foreground">
                              {session.startTime} – {session.endTime}
                            </p>
                          </div>
                          <span className="rounded-full bg-destructive/10 px-2.5 py-1 text-[11px] font-bold text-destructive">
                            Sold out
                          </span>
                        </div>
                      ) : (
                        <Link
                          key={session.id}
                          to={sessionBookUrl}
                          state={createActivityNavState(origin)}
                          className="flex items-center justify-between gap-3 rounded-xl border border-border bg-white px-3.5 py-2.5 transition hover:border-[var(--ink)]/40 active:scale-[0.99]"
                        >
                          <div>
                            <p className="text-[13px] font-bold text-foreground">
                              {formatDateShort(session.dateIso)}
                            </p>
                            <p className="text-[12px] text-muted-foreground">
                              {session.startTime} – {session.endTime}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/20 px-2.5 py-1 text-[11px] font-bold text-foreground">
                            <span>
                              {session.remainingSeats} of {session.capacity}{' '}
                              {session.remainingSeats === 1 ? 'seat' : 'seats'}{' '}
                              left
                            </span>
                            <ChevronRight size={13} />
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Clickable rows */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setAboutOpen(true)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 text-left transition hover:bg-secondary/60 active:scale-[0.99]"
                >
                  <div>
                    <p className="text-[15px] font-bold text-foreground">
                      About this listing
                    </p>
                    <p className="mt-0.5 text-[13px] text-muted-foreground">
                      What you&apos;ll do, what&apos;s included, good to know
                    </p>
                  </div>
                  <ChevronRight
                    size={18}
                    className="shrink-0 text-muted-foreground"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('review')}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 text-left transition hover:bg-secondary/60 active:scale-[0.99]"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand/20">
                      <Star
                        size={15}
                        className="fill-[#22c55e] text-[#22c55e]"
                      />
                    </span>
                    <div>
                      <p className="text-[15px] font-bold text-foreground">
                        {displayedReviewCount > 0
                          ? `${displayedRating.toFixed(1)} · ${displayedReviewCount} ${
                              displayedReviewCount === 1 ? 'review' : 'reviews'
                            }`
                          : 'No reviews yet'}
                      </p>
                      <p className="text-[12px] text-muted-foreground">
                        {canSubmitReview
                          ? 'Tap to write your verified review'
                          : 'Verified guests from Bangkok & beyond'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    size={18}
                    className="shrink-0 text-muted-foreground"
                  />
                </button>
              </div>

              {/* Cancellation Policy */}
              <div className="flex items-start gap-3 rounded-2xl border border-border bg-card px-4 py-3.5">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground">
                  <ShieldCheck size={16} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[13px] font-bold text-foreground">
                    Cancellation policy
                  </p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                    {activity.cancellationPolicy}
                  </p>
                </div>
              </div>

              {/* Studio Profile Strip */}
              <div className="rounded-2xl bg-secondary/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    Hosted by
                  </p>
                  {activity.studioId && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-foreground shadow-2xs">
                      <BadgeCheck
                        size={13}
                        className="text-[#16a34a]"
                        aria-hidden="true"
                      />
                      Verified Studio
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[15px] font-bold text-foreground">
                  {activity.hostName}
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                  {activity.hostBio}
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-5">
              <ReviewsList
                rating={displayedRating}
                reviewCount={displayedReviewCount}
                reviews={displayedReviews}
                loading={isSupabaseConfigured && reviewsLoading}
                canSubmitReview={isSupabaseConfigured && canSubmitReview}
                hasReviewed={isSupabaseConfigured && hasReviewed}
                onSubmitReview={
                  isSupabaseConfigured ? handleSubmitReview : undefined
                }
              />
            </div>
          )}
        </div>
      </div>

      {/* Sticky bottom CTA bar */}
      <div className="shrink-0 border-t border-border bg-background/95 px-5 py-3.5 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <div className="shrink-0">
            <p className="text-[20px] font-bold leading-tight text-foreground">
              {formatPrice(activity.price)}
            </p>
            <p className="text-xs font-medium text-muted-foreground">
              per person
            </p>
          </div>
          <Link
            to={bookPath}
            state={createActivityNavState(origin)}
            className="gs-btn flex-1 bg-brand px-6 text-brand-foreground shadow-sm hover:brightness-[0.98]"
          >
            BOOK NOW
          </Link>
        </div>
      </div>

      {/* About this listing bottom sheet */}
      <AboutActivitySheet
        open={aboutOpen}
        activity={activity}
        onClose={() => setAboutOpen(false)}
      />
    </div>
  );
}
