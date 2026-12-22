import React from 'react';
import { Tag } from 'lucide-react-native';
import { getCategoryVisual } from '@/constants/category-visuals';
import { colors } from '@/constants/theme';

export const CategoryGlyph = React.memo(function CategoryGlyph({ slug }: { slug: string }) {
  const Icon = getCategoryVisual(slug)?.Icon ?? Tag;
  return <Icon size={24} strokeWidth={1.85} color={colors.brand.ink} accessible={false} />;
});
