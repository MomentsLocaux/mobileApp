import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { borderRadius, colors, spacing, typography } from '@/constants/theme';
import { HOME_TIME_SLOTS, type HomeTimeSlot } from '@/utils/home-feed';

type Props = {
  radar?: boolean;
  value: HomeTimeSlot;
  onChange: (slot: HomeTimeSlot) => void;
};

export function HomeTimeSelector({ value, onChange, radar = false }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={radar ? styles.periods : styles.row}
      accessibilityRole="radiogroup"
      accessibilityLabel="Période autour de toi"
    >
      {HOME_TIME_SLOTS.map((slot) => {
        const selected = slot.key === value;
        return (
          <Pressable
            key={slot.key}
            accessibilityRole="radio"
            accessibilityState={{ selected, checked: selected }}
            accessibilityLabel={slot.accessibilityLabel}
            onPress={() => {
              if (!selected) onChange(slot.key);
            }}
            style={radar
              ? [styles.period, selected && styles.periodSelected]
              : [styles.chip, selected && styles.chipSelected]}
          >
            <Text style={radar ? [styles.periodText, selected && styles.periodTextSelected] : [styles.label, selected && styles.labelSelected]}>
              {slot.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  periods: { flexDirection: 'row', alignItems: 'flex-end', flexGrow: 1, justifyContent: 'space-between', gap: spacing.sm, paddingRight: spacing.l },
  period: {
    minHeight: 44,
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  periodSelected: { borderBottomColor: colors.brand.secondary },
  periodText: { ...typography.subtitle, fontSize: 13, lineHeight: 18, color: colors.brand.textSecondary },
  periodTextSelected: { ...typography.label, fontSize: 13, fontFamily: typography.h2.fontFamily, fontWeight: '700', color: colors.brand.text },
  row: {
    gap: spacing.sm,
    paddingRight: spacing.md,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.full,
    backgroundColor: colors.brand.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.neutral[200],
  },
  chipSelected: {
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.ink,
    borderBottomWidth: 3,
  },
  label: {
    ...typography.label,
    color: colors.brand.text,
  },
  labelSelected: {
    color: colors.brand.onAccent,
    fontWeight: '700',
  },
});
