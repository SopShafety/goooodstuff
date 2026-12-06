import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ChevronRight,
  Clock,
  MapPin,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { formatPrice } from '../data/activities';
import { useAppStore } from '../store/AppStoreContext';
import { PhotoCarousel } from '../components/activity/PhotoCarousel';
import { AboutActivitySheet } from '../components/activity/AboutActivitySheet';
import { ReviewsList } from '../components/activity/ReviewsList';
import {
  CategoryIcon,
  getActivityCategoryLabel,
} from '../components/CategoryIcon';
import {
  createActivityNavState,
  getActivityOrigin,
} from '../utils/navigation';

type DetailTab = 'detail' | 'review';

export default function ActivityDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { getActivity, isSaved, toggleSave, showToast } = useAppStore();
  const origin = getActivityOrigin(location.state);

  const [activeTab, setActiveTab] = useState<DetailTab>('detail');
  const [aboutOpen, setAboutOpen] = useState(false);

  const activity = getActivity(slug);

  if (!activity) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary text-foreground">
          <Sparkles size={26} />
        </div>
        <h1 className="gs-title mt-5 text-3xl text-foreground">
          Activity not found
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This experience may have moved or is no longer listed. Explore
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
              aria-label="Activity sections"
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
                      {activity.rating.toFixed(1)}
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

              {/* Clickable rows */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setAboutOpen(true)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 text-left transition hover:bg-secondary/60 active:scale-[0.99]"
                >
                  <div>
                    <p className="text-[15px] font-bold text-foreground">
                      About this activity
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
                        {activity.rating.toFixed(1)} · {activity.reviewCount}{' '}
                        reviews
                      </p>
                      <p className="text-[12px] text-muted-foreground">
                        Verified guests from Bangkok &amp; beyond
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    size={18}
                    className="shrink-0 text-muted-foreground"
                  />
                </button>
              </div>

              {/* Host strip */}
              <div className="rounded-2xl bg-secondary/70 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Hosted by
                </p>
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
                rating={activity.rating}
                reviewCount={activity.reviewCount}
                reviews={activity.reviews}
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
            to={`/activity/${activity.slug}/book`}
            state={createActivityNavState(origin)}
            className="gs-btn flex-1 bg-brand px-6 text-brand-foreground shadow-sm hover:brightness-[0.98]"
          >
            BOOK NOW
          </Link>
        </div>
      </div>

      {/* About this activity bottom sheet */}
      <AboutActivitySheet
        open={aboutOpen}
        activity={activity}
        onClose={() => setAboutOpen(false)}
      />
    </div>
  );
}
