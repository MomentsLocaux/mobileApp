import React from 'react';
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Search, List, Map as MapIcon } from 'lucide-react-native';
import { colors, spacing, borderRadius, typography, shadows } from '@/constants/theme';
import { SEARCH_TEMPORAL_CHOICES, type SearchTemporalChoice } from '@/utils/search-temporal-choice';

export function SearchPill({ compact, label, active, accessibilityLabel, onPress }: {
  compact?: boolean;
  label: string;
  active?: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[styles.searchPill, compact && styles.compactPill]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
    >
      <Search size={18} color={colors.brand.textSecondary} />
      <Text
        style={[styles.searchText, compact && styles.compactText, active ? styles.searchTextActive : null]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function SearchViewSwitch({ listMode, onChange }: {
  listMode: boolean;
  onChange: (mode: 'list' | 'map') => void;
}) {
  return (
    <View style={styles.switchRow}>
      {(['list', 'map'] as const).map((mode) => {
        const selected = listMode === (mode === 'list');
        const Icon = mode === 'list' ? List : MapIcon;
        return (
          <TouchableOpacity
            key={mode}
            accessibilityRole="tab"
            accessibilityLabel={mode === 'list' ? 'Liste' : 'Carte'}
            accessibilityState={{ selected }}
            style={styles.switchOption}
            onPress={() => { if (!selected) onChange(mode); }}
          >
            <View style={[styles.switchFace, selected && styles.selectedOption]}>
              <Icon size={19} color={selected ? colors.brand.onAccent : colors.brand.textSecondary}
                strokeWidth={selected ? 2.4 : 1.8} />
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function SearchTimeChoices({ value, onChange }: {
  value: SearchTemporalChoice | null;
  onChange: (choice: SearchTemporalChoice) => void;
}) {
  return (
    <View style={styles.row}>
      {SEARCH_TEMPORAL_CHOICES.map(choice => (
        <Chip key={choice.key} label={choice.label} active={value === choice.key} onPress={() => onChange(choice.key)} />
      ))}
    </View>
  );
}

type ChipTone = {
  inactiveBackgroundColor?: string;
  inactiveTextColor?: string;
  inactiveBorderColor?: string;
  activeBackgroundColor?: string;
  activeTextColor?: string;
  activeBorderColor?: string;
};

export const Chip = ({
  label,
  active,
  onPress,
  tone,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  tone?: ChipTone;
}) => {
  const isActive = !!active;
  return (
    <TouchableOpacity
      style={[
        styles.chip,
        active && styles.chipActive,
        tone?.inactiveBackgroundColor ? { backgroundColor: tone.inactiveBackgroundColor } : null,
        tone?.inactiveBorderColor ? { borderColor: tone.inactiveBorderColor, borderWidth: 1 } : null,
        isActive && tone?.activeBackgroundColor ? { backgroundColor: tone.activeBackgroundColor } : null,
        isActive && tone?.activeBorderColor ? { borderColor: tone.activeBorderColor, borderWidth: 1 } : null,
      ]}
      onPress={onPress}
    >
      <Text
        style={[
          styles.chipText,
          active && styles.chipTextActive,
          tone?.inactiveTextColor ? { color: tone.inactiveTextColor } : null,
          isActive && tone?.activeTextColor ? { color: tone.activeTextColor } : null,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  searchPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: colors.brand.surface,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 4,
  },
  compactPill: { minHeight: 44, paddingHorizontal: spacing.sm },
  compactText: { ...typography.label, marginLeft: spacing.xs },
  searchText: {
    marginLeft: spacing.sm,
    color: colors.brand.textSecondary,
    ...typography.body,
    flex: 1,
  },
  searchTextActive: {
    color: colors.brand.text,
    fontWeight: '600',
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  chipActive: {
    backgroundColor: colors.brand.secondary,
    borderWidth: 1,
    borderColor: colors.brand.secondary,
  },
  chipText: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  chipTextActive: {
    color: colors.brand.primary,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    backgroundColor: colors.brand.surfaceMuted,
    borderRadius: borderRadius.full,
  },
  switchOption: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  switchFace: { width: 40, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.full },
  selectedOption: { backgroundColor: colors.brand.secondary },
});

export const dateTabs = [{ value: 'dates', label: 'Dates' }, { value: 'periods', label: 'Périodes' }] as const;

export const sectionStyles = StyleSheet.create({
  card: {
    ...shadows.sm,
    borderRadius: 24,
    backgroundColor: colors.brand.surface,
    marginBottom: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.brand.line,
  },
  cardActive: { ...shadows.md },
  cardHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cardTitle: {
    ...typography.bodyBold,
    lineHeight: 32,
    color: colors.brand.text,
  },
  cardSummary: {
    ...typography.bodySmall,
    color: colors.brand.textSecondary,
    flexShrink: 1,
    marginLeft: spacing.sm,
    textAlign: 'right',
  },
  cardBody: {
    overflow: 'hidden',
  },
  cardContent: {
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  cardContentFloating: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
  },
});
