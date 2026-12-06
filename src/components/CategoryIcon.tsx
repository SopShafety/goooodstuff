import {
  Flower2,
  Landmark,
  Mountain,
  Palette,
  Sparkles,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import type { ActivityCategory } from '../types';

export function getActivityCategoryLabel(activity: {
  category: ActivityCategory;
  customCategoryLabel?: string;
}): string {
  return activity.customCategoryLabel?.trim() || activity.category;
}

interface CategoryIconProps {
  category: ActivityCategory;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

export function CategoryIcon({
  category,
  size = 16,
  strokeWidth = 2,
  className = '',
}: CategoryIconProps) {
  const props = { size, strokeWidth, className, 'aria-hidden': true as const };

  switch (category) {
    case 'Craft':
      return <Palette {...props} />;
    case 'Food':
      return <UtensilsCrossed {...props} />;
    case 'Culture':
      return <Landmark {...props} />;
    case 'Wellness':
      return <Flower2 {...props} />;
    case 'Outdoor':
      return <Mountain {...props} />;
    case 'Social':
      return <Users {...props} />;
    case 'Other':
      return <Sparkles {...props} />;
  }
}
