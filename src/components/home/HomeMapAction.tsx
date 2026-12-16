import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, Map as MapIcon } from 'lucide-react-native';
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
      style={({ pressed }) => [
        styles.target, header && styles.header, metric && styles.cell,
        disabled && styles.disabled, pressed && styles.pressed,
      ]}
    >
      <View style={[styles.pill, header && styles.small, city && styles.city, metric && styles.metric]}>
        {!metric && variant !== 'textOnly' && (
          <View style={styles.icon}>
            <Icon size={city ? 23 : 16} color={colors.primary[800]} strokeWidth={2} />
          </View>
        )}
        <View style={[styles.copy, metric && styles.center]}>
          <View style={styles.line}>
            <Text style={[styles.label, city && styles.cityLabel, metric && styles.number]}>{label}</Text>
            {metric && !disabled && <ArrowRight size={14} color={colors.primary[800]} />}
          </View>
          {detail ? <Text style={[styles.detail, metric && styles.caption]}>{detail}</Text> : null}
        </View>
        {(variant === 'wide' || city) && (
          <View style={[styles.icon, city && styles.go]}>
            <ArrowRight size={city ? 19 : 15} color={city ? colors.brand.onAccent : colors.primary[800]} />
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { minHeight: 44, justifyContent: 'center' },
  header: { maxWidth: '48%' },
  cell: { flex: 1 },
  icon: { flexShrink: 0 },
  pill: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    borderRadius: 28, borderWidth: 1, borderColor: colors.primary[200],
    backgroundColor: colors.brand.surfaceMuted, paddingVertical: 10, paddingHorizontal: 14,
  },
  small: { paddingVertical: 7, paddingHorizontal: 10, gap: 5 },
  city: { paddingLeft: spacing.md, paddingRight: 10, gap: 12, borderColor: colors.primary[300] },
  metric: {
    flex: 1, paddingHorizontal: 2, paddingVertical: 7, borderRadius: 22,
    backgroundColor: colors.brand.surface, borderColor: colors.brand.line,
  },
  copy: { flexShrink: 1 },
  center: { alignItems: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  label: { ...typography.label, color: colors.brand.text, flexShrink: 1, textAlign: 'center' },
  cityLabel: { fontSize: 16, lineHeight: 21, textAlign: 'left' },
  number: { ...typography.h4, fontFamily: typography.h2.fontFamily, fontWeight: '700' },
  detail: { ...typography.caption, color: colors.brand.textSecondary, marginTop: 1 },
  caption: { textAlign: 'center' },
  go: { marginLeft: 'auto', width: 34, height: 34, borderRadius: 17, backgroundColor: colors.brand.secondary, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.72, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.58 },
});
