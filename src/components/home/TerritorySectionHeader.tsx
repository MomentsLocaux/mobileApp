import { homeAction } from './home-action-styles';
import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { colors, spacing, typography } from '@/constants/theme';

type Props = {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  inset?: boolean;
  action: string;
  onSeeMore: () => void;
};

export function TerritorySectionHeader({ icon: Icon, title, subtitle, action, actionLabel, inset = true, onSeeMore }: Props) {
  const { width } = useWindowDimensions();
  return (
    <View style={[styles.header, !inset && styles.flush]}>
      <View style={styles.row}>
        <Icon size={32} color="#507D0A" strokeWidth={2.2} />
        <Text style={[styles.title, width < 360 && typography.h6]} accessibilityRole="header">{title}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel ?? `${action} sur la carte. ${title}`}
          onPress={onSeeMore}
          style={({ pressed }) => [styles.more, pressed && homeAction.pressed]}
        >
          <Text style={styles.moreLabel}>{action}</Text>
        </Pressable>
      </View>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.md, gap: 5 },
  flush: { paddingLeft: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.h4, flex: 1, color: colors.brand.text, letterSpacing: -0.5 },
  subtitle: { ...typography.bodySmall, color: colors.brand.text },
  more: { justifyContent: 'center', minHeight: 44 },
  moreLabel: { ...typography.label, color: colors.primary[800], textDecorationLine: 'underline' },
});
