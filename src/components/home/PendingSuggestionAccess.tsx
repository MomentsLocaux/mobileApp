import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { colors, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/hooks';
import { loadMySuggestionHistory } from '@/services/suggestion-history.service';
import type { SuggestionHistoryItem } from '@/utils/suggestion-history';

function pendingSuggestion(items: SuggestionHistoryItem[]): SuggestionHistoryItem | null {
  return (
    items.find((item) => item.kind === 'event_suggest' && item.status === 'pending' && item.href) ??
    null
  );
}

/** Quick way back to a suggestion that is still waiting for review. */
export function PendingSuggestionAccess() {
  const router = useRouter();
  const { profile, session } = useAuth();
  const [item, setItem] = useState<SuggestionHistoryItem | null>(null);

  const refresh = useCallback(async () => {
    if (!session || !profile?.id) {
      setItem(null);
      return;
    }
    try {
      const result = await loadMySuggestionHistory(profile.id);
      setItem(pendingSuggestion(result.items));
    } catch (error) {
      console.warn('pending suggestion access', error);
      setItem(null);
    }
  }, [profile?.id, session]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  if (!item?.href) return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Modifier la suggestion ${item.title}, en validation`}
      onPress={() => router.push(item.href as never)}
      style={styles.row}
    >
      <View style={styles.copy}>
        <Text style={styles.kicker}>Ta suggestion</Text>
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.detail}>En validation</Text>
      </View>
      <Text style={styles.action}>Modifier</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    marginHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.brand.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  kicker: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    fontFamily: typography.subtitle.fontFamily,
    fontWeight: '500',
  },
  title: {
    ...typography.body,
    color: colors.brand.text,
    fontWeight: '700',
  },
  detail: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  action: {
    ...typography.bodySmall,
    color: colors.brand.secondary,
    fontWeight: '700',
  },
});
