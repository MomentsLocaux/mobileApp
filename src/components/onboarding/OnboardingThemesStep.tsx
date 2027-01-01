import React, { useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Plus } from 'lucide-react-native';
import {
  CATEGORY_VISUALS,
  CATEGORY_VISUAL_LABELS,
  CATEGORY_VISUAL_SLUGS,
  type CategoryVisualSlug,
} from '@/constants/category-visuals';
import { getCategoryColor, getCategoryTextColor } from '@/constants/categories';
import { getCategoryHint } from '@/constants/category-hints';

import { borderRadius, colors, spacing, typography } from '@/constants/theme';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { useTaxonomyStore } from '@/store/taxonomyStore';
import { haptics } from '@/utils/haptics';

// Offline copies of the event-media/category-defaults collection.
const covers: Record<CategoryVisualSlug, number> = {
  'arts-culture': require('../../../assets/images/onboarding/arts-culture.jpg'),
  'ateliers-apprentissage': require('../../../assets/images/onboarding/ateliers-apprentissage.jpg'),
  'famille-enfants': require('../../../assets/images/onboarding/famille-enfants.jpg'),
  'fetes-animations': require('../../../assets/images/onboarding/fetes-animations.jpg'),
  'gastronomie-saveurs': require('../../../assets/images/onboarding/gastronomie-saveurs.jpg'),
  'insolite-ephemere': require('../../../assets/images/onboarding/insolite-ephemere.jpg'),
  'marches-artisanat': require('../../../assets/images/onboarding/marches-artisanat.jpg'),
  'nature-bienetre': require('../../../assets/images/onboarding/nature-bienetre.jpg'),
  'sport-loisirs': require('../../../assets/images/onboarding/sport-loisirs.jpg'),
  'vie-locale': require('../../../assets/images/onboarding/vie-locale.jpg'),
};

function CategoryCover({ slug, url }: { slug: CategoryVisualSlug; url?: string | null }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const remote = url && url !== failedUrl ? url : undefined;
  return (
    <Image accessible={false} style={StyleSheet.absoluteFill} resizeMode="cover"
      source={remote ? { uri: remote } : covers[slug]}
      defaultSource={covers[slug]}
      onError={remote ? () => setFailedUrl(remote) : undefined}
    />
  );
}

type Props = {
  selected: string[];
  onToggle: (slug: CategoryVisualSlug) => void;
  /** Prefer bulk replace when parent owns the selection array. */
  onSelectAll?: (slugs: CategoryVisualSlug[]) => void;
  /** Override copy — discover vs create_themes. */
  title?: string;
  subtitle?: string;
  /** Shown when nothing is selected. Discovery uses this for “all themes”. */
  emptyHint?: string;
};

/** PREF-P0-003 — cold-start theme declaration (skip = empty selection OK). */
export function OnboardingThemesStep({
  selected,
  onToggle,
  onSelectAll,
  title = 'Qu’est-ce qui t’attire ?',
  subtitle = 'Choisis ce qui te plaît. Sans sélection, découvre tous les thèmes.',
  emptyHint = 'Aucune catégorie sélectionnée',
}: Props) {
  useTaxonomy();
  const categoriesMap = useTaxonomyStore((state) => state.categoriesMap);
  const selectedSet = new Set(selected);
  const allSelected = CATEGORY_VISUAL_SLUGS.every((slug) => selectedSet.has(slug));

  const handleSelectAll = () => {
    haptics.selection();
    const next = allSelected ? [] : [...CATEGORY_VISUAL_SLUGS];
    if (onSelectAll) {
      onSelectAll(next);
      return;
    }
    // Fallback: toggle only slugs that need to change.
    for (const slug of CATEGORY_VISUAL_SLUGS) {
      const isSelected = selectedSet.has(slug);
      if (allSelected ? isSelected : !isSelected) {
        onToggle(slug);
      }
    }
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      <View style={styles.categoryHeaderRow}>
        <Text style={styles.selectionHint} accessibilityLiveRegion="polite">
          {selected.length === 0
            ? emptyHint
            : `${selected.length} sélectionnée${selected.length > 1 ? 's' : ''}`}
        </Text>
        <TouchableOpacity
          style={[styles.selectAllButton, allSelected && styles.selectAllButtonActive]}
          onPress={handleSelectAll}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: allSelected }}
          aria-checked={allSelected}
          accessibilityLabel={allSelected ? 'Effacer' : 'Tout choisir'}
        >
          <Text style={[styles.selectAllText, allSelected && styles.selectAllTextActive]}>
            {allSelected ? 'Effacer' : 'Tout choisir'}
          </Text>
        </TouchableOpacity>
      </View>
      <View style={styles.categoryList}>
        {CATEGORY_VISUAL_SLUGS.map((slug) => {
          const { Icon } = CATEGORY_VISUALS[slug];
          const active = selectedSet.has(slug);
          const category = categoriesMap[slug];
          const label = category?.label?.trim() || CATEGORY_VISUAL_LABELS[slug];
          const hint = getCategoryHint(slug);
          const categoryColor = getCategoryColor(slug);
          return (
            <TouchableOpacity
              key={slug}
              onPress={() => onToggle(slug)}
              activeOpacity={0.75}
              style={styles.categoryCard}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: active }}
              aria-checked={active}
              accessibilityLabel={`Catégorie ${label}. ${hint}`}
            >
              <CategoryCover slug={slug} url={category?.default_cover_url} />
              <LinearGradient style={StyleSheet.absoluteFill} locations={[0, 0.38, 1]} colors={['#09281B00', '#09281B00', '#09281BEB']} />
              <View style={[styles.categoryBadge, active && { backgroundColor: categoryColor }]}>
                {active ? <Icon size={20} color={getCategoryTextColor(slug)} strokeWidth={2} /> : <Plus size={16} color={colors.brand.page} strokeWidth={2.5} />}
              </View>
              <Text style={styles.categoryLabel}>{label}</Text>
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.outline,
                { borderColor: categoryColor, borderWidth: active ? 3 : 1.5 },
              ]} />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.md,
  },
  title: {
    ...typography.h2,
    letterSpacing: -1.1,
    color: colors.brand.text,
  },
  subtitle: {
    ...typography.bodySmall,
    color: colors.brand.textSecondary,
    lineHeight: 22,
  },
  categoryHeaderRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap',
    gap: spacing.sm,
  },
  selectionHint: {
    ...typography.bodySmall,
    color: colors.brand.textSecondary,
  },
  selectAllButton: {
    minHeight: 44,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.brand.line,
    backgroundColor: colors.brand.surfaceMuted,
  },
  selectAllButtonActive: {
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
  },
  selectAllText: {
    ...typography.label,
    color: colors.brand.text,
  },
  selectAllTextActive: {
    color: colors.brand.onAccent,
  },
  categoryList: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.sm },
  categoryCard: {
    width: '49%', minHeight: 124, overflow: 'hidden', justifyContent: 'flex-end',
    borderRadius: 20,
    paddingHorizontal: spacing.sm, paddingBottom: spacing.sm, paddingTop: 44, backgroundColor: colors.brand.text,
  },
  outline: { borderRadius: 20 },
  categoryLabel: { ...typography.label, color: '#FFFFFF' },
  categoryBadge: {
    position: 'absolute', top: spacing.sm, right: spacing.sm, width: 32, height: 32,
    borderRadius: 16, borderWidth: 1, borderColor: '#FFFFFF', backgroundColor: '#12372E66',
    alignItems: 'center', justifyContent: 'center',
  },
});
