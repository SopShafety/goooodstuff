import { describe, expect, it } from 'vitest';
import {
  createActivityNavState,
  getActivityOrigin,
} from '../../src/utils/navigation';

describe('getActivityOrigin', () => {
  it.each(['/discover', '/profile', '/bookings', '/host'] as const)(
    'returns the valid origin %s',
    (from) => {
      expect(getActivityOrigin({ from })).toBe(from);
      expect(getActivityOrigin(createActivityNavState(from))).toBe(from);
    }
  );

  it('falls back to /discover for missing state', () => {
    expect(getActivityOrigin(undefined)).toBe('/discover');
    expect(getActivityOrigin(null)).toBe('/discover');
    expect(getActivityOrigin({})).toBe('/discover');
    expect(getActivityOrigin('/profile')).toBe('/discover');
  });

  it('falls back to /discover for booking and activity routes', () => {
    expect(getActivityOrigin({ from: '/booking/abc' })).toBe('/discover');
    expect(getActivityOrigin({ from: '/activity/abc' })).toBe('/discover');
    expect(getActivityOrigin({ from: '/listings/abc' })).toBe('/discover');
  });

  it('falls back to /discover for non-string origins', () => {
    expect(getActivityOrigin({ from: 1 })).toBe('/discover');
    expect(getActivityOrigin({ from: null })).toBe('/discover');
  });
});
