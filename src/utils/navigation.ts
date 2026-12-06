export type ActivityOrigin = '/discover' | '/profile' | '/bookings' | '/host';
export type ListingOrigin = ActivityOrigin;

export interface ActivityNavState {
  from?: ActivityOrigin;
}
export type ListingNavState = ActivityNavState;

const VALID_ORIGINS: ReadonlySet<string> = new Set<ActivityOrigin>([
  '/discover',
  '/profile',
  '/bookings',
  '/host',
]);

// Back navigation must never loop into an /activity/* or /booking/* step, so fall back to '/discover'
export function getActivityOrigin(state: unknown): ActivityOrigin {
  if (state && typeof state === 'object' && 'from' in state) {
    const candidate = (state as { from?: unknown }).from;
    if (typeof candidate === 'string' && VALID_ORIGINS.has(candidate)) {
      return candidate as ActivityOrigin;
    }
  }
  return '/discover';
}

export function createActivityNavState(from: ActivityOrigin): ActivityNavState {
  return { from };
}

export function getListingPath(slug: string, sub?: string): string {
  const encoded = encodeURIComponent(slug);
  return sub ? `/listings/${encoded}/${sub}` : `/listings/${encoded}`;
}
