import { WidgetArt } from './WidgetArt';
import { homeAction } from './home-action-styles';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Map as MapIcon } from 'lucide-react-native';
import { colors, spacing, typography } from '@/constants/theme';

type Props = {
  icon?: typeof MapIcon;
  onPress: () => void;
  accessibilityLabel: string;
  label?: string;
  detail?: string;
  variant?: 'header' | 'wide' | 'city' | 'metric' | 'textOnly';
  disabled?: boolean;
};

export function HomeMapAction({
  onPress, accessibilityLabel, icon: Icon = MapIcon, label = 'Voir tout', detail, variant = 'header', disabled = false,
}: Props) {
  const metric = variant === 'metric';
  const city = variant === 'city';
  const header = variant === 'header';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.target, header && styles.header, metric && styles.cell, disabled && styles.disabled]}
    >
      {({ pressed }) => (
        <View style={[
          styles.pill, header && styles.small, city && styles.city, metric && styles.metric,
          !disabled && homeAction.raised, !disabled && pressed && homeAction.pressed,
        ]}>
          {city && <WidgetArt id="pulse" mode="header" />}
          {!metric && variant !== 'textOnly' && (
            <Icon size={city ? 23 : 16} color={colors.primary[800]} strokeWidth={2} />
          )}
          <View style={[styles.copy, metric && styles.center]}>
            <Text style={[styles.label, city && styles.cityLabel, metric && styles.number]}>{label}</Text>
            {detail ? <Text style={[styles.detail, metric && styles.caption]}>{detail}</Text> : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { minHeight: 44, justifyContent: 'center' },
  header: { maxWidth: '48%' },
  cell: { flex: 1 },
  pill: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    borderRadius: 28, borderWidth: 1, borderColor: colors.primary[200],
    backgroundColor: colors.brand.surfaceMuted, paddingVertical: 10, paddingHorizontal: 14,
  },
  small: { paddingVertical: 7, paddingHorizontal: 10, gap: 5 },
  city: { paddingHorizontal: spacing.md, gap: 12, borderColor: colors.primary[300] },
  metric: {
    flex: 1, paddingHorizontal: 2, paddingVertical: 7, borderRadius: 22,
    backgroundColor: colors.brand.surface, borderColor: colors.brand.line,
  },
  copy: { flexShrink: 1 },
  center: { alignItems: 'center' },
  label: { ...typography.label, color: colors.brand.text, flexShrink: 1, textAlign: 'center' },
  cityLabel: { fontSize: 16, lineHeight: 21, textAlign: 'left' },
  number: { ...typography.h4, fontFamily: typography.h2.fontFamily, fontWeight: '700' },
  detail: { ...typography.caption, color: colors.brand.textSecondary, marginTop: 1 },
  caption: { textAlign: 'center' },
  disabled: { opacity: 0.58 },
});
