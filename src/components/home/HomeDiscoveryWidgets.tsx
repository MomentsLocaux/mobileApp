import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, spacing, typography } from '@/constants/theme';

export function ScheduleTile({
  name,
  ids,
  error,
  onRetry,
  onOpen,
}: {
  name: string;
  ids?: string[];
  error: boolean;
  onRetry: () => void;
  onOpen: (ids: string[]) => void;
}) {
  const label = error ? 'Réessayer' : ids ? String(ids.length) : '…';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name + ' · ' + label}
      disabled={!error && !ids?.length}
      style={({ pressed }) => [styles.metric, pressed && { opacity: 0.75 }]}
      onPress={() => (error ? onRetry() : ids && onOpen(ids))}
    >
      <Text style={error ? styles.caption : styles.value}>{label}</Text>
      <Text style={styles.caption}>{name}</Text>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  metric: { flex: 1, justifyContent: 'flex-end', padding: spacing.md, paddingTop: 50 },
  value: { ...typography.h2, fontSize: 34, lineHeight: 43, color: colors.brand.surface },
  caption: { ...typography.label, color: colors.brand.surface },
});
