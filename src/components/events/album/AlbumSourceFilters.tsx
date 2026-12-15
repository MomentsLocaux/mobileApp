import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Plus } from 'lucide-react-native';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { borderRadius, colors, spacing, typography } from '@/constants/theme';
import { haptics } from '@/utils/haptics';

export type AlbumSourceFilter = 'all' | 'organizer' | 'community';

type SourceFiltersProps = {
  selected: AlbumSourceFilter;
  counts: Record<AlbumSourceFilter, number>;
  onSelect: (filter: AlbumSourceFilter) => void;
};

const LABELS: Record<AlbumSourceFilter, string> = {
  all: 'Tous',
  organizer: 'Organisateur',
  community: 'Communauté',
};

export function AlbumSourceFilters({ selected, counts, onSelect }: SourceFiltersProps) {
  return (
    <View style={styles.segmented}>
      {(Object.keys(LABELS) as AlbumSourceFilter[]).map((filter) => {
        const active = selected === filter;
        return (
          <Pressable
            key={filter}
            style={[styles.segment, active && styles.segmentActive]}
            onPress={() => {
              haptics.selection();
              onSelect(filter);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]}>
              {LABELS[filter]}
            </Text>
            <View style={[styles.count, active && styles.countActive]}>
              <Text style={[styles.countText, active && styles.countTextActive]}>
                {counts[filter]}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export type AlbumContributor = {
  id: string;
  name: string;
  avatarUrl: string | null;
};

type ContributorStripProps = {
  contributors: AlbumContributor[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onAdd: () => void;
};

export function AlbumContributorStrip({
  contributors,
  selectedId,
  onSelect,
  onAdd,
}: ContributorStripProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.contributors}
    >
      <Pressable
        style={styles.contributor}
        onPress={onAdd}
        accessibilityRole="button"
        accessibilityLabel="Ajouter une publication"
      >
        <View style={[styles.avatarRing, styles.addRing]}>
          <Plus size={24} color={colors.brand.secondary} />
        </View>
        <Text style={styles.contributorLabel}>Ajouter</Text>
      </Pressable>
      {contributors.map((contributor) => {
        const active = selectedId === contributor.id;
        return (
          <Pressable
            key={contributor.id}
            style={styles.contributor}
            onPress={() => {
              haptics.selection();
              onSelect(active ? null : contributor.id);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`Filtrer par ${contributor.name}`}
          >
            <View style={[styles.avatarRing, active && styles.avatarRingActive]}>
              <UserAvatar uri={contributor.avatarUrl} name={contributor.name} size={48} />
            </View>
            <Text style={[styles.contributorLabel, active && styles.contributorLabelActive]} numberOfLines={1}>
              {contributor.name.split(' ')[0]}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  segmented: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    padding: 3,
    flexDirection: 'row',
    borderRadius: borderRadius.md,
    backgroundColor: colors.brand.line,
  },
  segment: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    paddingHorizontal: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: borderRadius.sm,
  },
  segmentActive: {
    backgroundColor: colors.brand.surface,
  },
  segmentLabel: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    fontWeight: '700',
  },
  segmentLabelActive: {
    color: colors.brand.text,
  },
  count: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  countActive: {
    backgroundColor: colors.brand.tint,
  },
  countText: {
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '800',
    color: colors.brand.textSecondary,
  },
  countTextActive: {
    color: colors.brand.secondary,
  },
  contributors: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  contributor: {
    width: 64,
    alignItems: 'center',
    gap: 5,
  },
  avatarRing: {
    width: 56,
    height: 56,
    borderRadius: 28,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  avatarRingActive: {
    borderColor: colors.brand.secondary,
  },
  addRing: {
    borderColor: colors.brand.secondary,
    borderStyle: 'dashed',
    backgroundColor: colors.brand.tint,
  },
  contributorLabel: {
    ...typography.caption,
    width: 64,
    textAlign: 'center',
    color: colors.brand.textSecondary,
  },
  contributorLabelActive: {
    color: colors.brand.secondary,
    fontWeight: '800',
  },
});
