import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { EventWithCreator } from '@/types/database';
import { colors, typography } from '@/constants/theme';
import { getCategoryColor, getCategoryLabel } from '@/constants/categories';
import { pickCategoryMetaSlug } from '@/constants/category-visuals';
import { useTaxonomyStore } from '@/store/taxonomyStore';

const white = colors.brand.surface;

export function usePublicationColor(event?: EventWithCreator) {
  const categories = useTaxonomyStore((s) => s.categoriesMap);
  return getCategoryColor(
    event?.category && categories[event.category]
      ? event.category
      : pickCategoryMetaSlug(event?.category_meta) || event?.category || '',
  );
}

export function StoryHeader({
  event,
  title,
  publishedAt,
}: {
  event?: EventWithCreator;
  title: string;
  publishedAt?: string | null;
}) {
  const color = usePublicationColor(event);
  const category = event ? getCategoryLabel(event.category || '', event.category_meta) : '';
  const published = publishedAt
    ? new Date(publishedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
    : '';
  return (
    <LinearGradient
      pointerEvents="none"
      colors={['rgba(0,0,0,0.84)', 'rgba(0,0,0,0.63)', 'transparent']}
      locations={[0, 0.65, 1]}
      style={styles.storyHeader}
    >
      {(!!category || !!published) && (
        <View style={styles.eyebrow}>
          {!!category && (
            <>
              <View style={[styles.categoryDot, { backgroundColor: color }]} />
              <Text style={styles.category} numberOfLines={1}>
                {category}
              </Text>
            </>
          )}
          {!!published && <Text style={styles.published}>Publié le {published}</Text>}
        </View>
      )}
      <Text accessibilityRole="header" style={styles.storyTitle} numberOfLines={3}>
        {title}
      </Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  storyHeader: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32, gap: 7 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  categoryDot: { width: 10, height: 10, borderRadius: 5, borderColor: white, borderWidth: 1 },
  category: { ...typography.label, color: white, flexShrink: 1 },
  published: { ...typography.caption, color: white, marginLeft: 'auto' },
  storyTitle: { ...typography.h3, color: white, textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 4 },
});
