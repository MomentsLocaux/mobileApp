import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, spacing, typography } from '@/constants/theme';

export function ScheduleTile({
  name,
  ids,
  error,
  onRetry,
  onEmpty,
  onOpen,
}: {
  name: string;
  ids?: string[];
  error: boolean;
  onRetry: () => void;
  onEmpty?: () => void;
  onOpen: (ids: string[]) => void;
}) {
  const empty = !error && ids?.length === 0;
  const label = error ? 'Réessayer' : empty ? 'Aucune sortie' : ids ? String(ids.length) : '…';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name + ' · ' + label + (empty && onEmpty ? ' · Modifier ma recherche' : '')}
      disabled={!error && (!ids || (empty && !onEmpty))}
      style={({ pressed }) => [styles.metric, pressed && { opacity: 0.75 }]}
      onPress={() => (error ? onRetry() : empty ? onEmpty?.() : ids && onOpen(ids))}
    >
      <Text style={error || empty ? styles.caption : styles.value}>{label}</Text>
      <Text style={styles.caption}>{name}</Text>
      {empty && onEmpty && <Text style={styles.caption}>Explorer ›</Text>}
    </Pressable>
  );
}
const styles = StyleSheet.create({
  metric: { flex: 1, justifyContent: 'flex-end', padding: spacing.md, paddingTop: 50 },
  value: { ...typography.h2, fontSize: 34, lineHeight: 43, color: colors.brand.surface },
  caption: { ...typography.label, color: colors.brand.surface },
});
