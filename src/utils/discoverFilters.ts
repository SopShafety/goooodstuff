import type {
  ListingCategory,
  TimeOfDay,
  BudgetTier,
  DurationBucket,
  SortOption,
} from '../types';

export type WhereFilter = 'all' | 'near-me';
export interface SheetFilters {
  categories: ListingCategory[];
  where: WhereFilter;
  timeOfDay: TimeOfDay[];
  budgetTiers: BudgetTier[];
  durationBuckets: DurationBucket[];
}
export const EMPTY_SHEET_FILTERS: SheetFilters = {
  categories: [],
  where: 'all',
  timeOfDay: [],
  budgetTiers: [],
  durationBuckets: [],
};
export const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'for-you', label: 'For You' },
  { value: 'top-rated', label: 'Top rated' },
  { value: 'price-low', label: 'Price: Low to High' },
  { value: 'soonest', label: 'Soonest' },
];
