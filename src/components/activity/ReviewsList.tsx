import { Star } from 'lucide-react';
import type { ActivityReview } from '../../types';

interface ReviewsListProps {
  rating: number;
  reviewCount: number;
  reviews: ActivityReview[];
}

export function ReviewsList({
  rating,
  reviewCount,
  reviews,
}: ReviewsListProps) {
  return (
    <div className="space-y-4">
      {/* Overall rating summary */}
      <div className="flex items-center gap-2 pt-1">
        <Star
          size={17}
          className="fill-[#22c55e] text-[#22c55e]"
          aria-hidden="true"
        />
        <span className="text-[15px] font-bold text-foreground">
          {rating.toFixed(1)} · {reviewCount} reviews
        </span>
      </div>

      {/* Review cards */}
      <div className="space-y-3.5">
        {reviews.map((review) => {
          const filledStars = Math.round(review.rating);
          return (
            <article
              key={review.id}
              className="rounded-3xl border border-border bg-card p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-foreground">
                    {review.initials}
                  </div>
                  <div>
                    <p className="text-[15px] font-bold leading-tight text-foreground">
                      {review.author}
                    </p>
                    <div
                      className="mt-1 flex items-center gap-0.5"
                      aria-label={`Rated ${review.rating} out of 5`}
                    >
                      {[1, 2, 3, 4, 5].map((starNum) => (
                        <Star
                          key={starNum}
                          size={12}
                          className={
                            starNum <= filledStars
                              ? 'fill-[#22c55e] text-[#22c55e]'
                              : 'fill-border text-border'
                          }
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Black rating pill badge */}
                <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-xs font-bold text-ink-foreground">
                  <Star
                    size={11}
                    className="fill-white text-white"
                    aria-hidden="true"
                  />
                  {review.rating.toFixed(1)}
                </span>
              </div>

              <p className="mt-3.5 text-[14px] leading-relaxed text-foreground/90">
                {review.text}
              </p>
              <p className="mt-3 text-xs font-medium text-muted-foreground">
                {review.date}
              </p>
            </article>
          );
        })}
      </div>
    </div>
  );
}
