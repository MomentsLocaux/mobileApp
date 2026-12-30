import React from 'react';
import { StyleSheet, Pressable, Text } from 'react-native';
import { WidgetArt } from './WidgetArt';
import { colors, spacing, typography } from '@/constants/theme';
import { formatTerritoryCount } from '@/utils/territory-activity';

type Props = {
  count: number;
  truncated: boolean;
  onPress: () => void;
};

export function NewDiscoveriesBanner({ count, truncated, onPress }: Props) {
  if (count <= 0) return null;
  const label = formatTerritoryCount(count, truncated);
  const ideas = count === 1 ? '1 nouveauté' : `${label} nouveautés`;
  const title = truncated ? 'Les 80 dernières nouveautés depuis ta visite' : `${ideas} depuis ta dernière visite`;
  return (
    <Pressable
      style={({ pressed }) => [styles.banner, pressed && { opacity: 0.85 }]}
      accessibilityRole="button"
      accessibilityLabel={title + '. Voir sur la carte.'}
      onPress={onPress}
    >
      <WidgetArt id="publications" mode="banner" />
      <Text style={styles.title}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { marginHorizontal: spacing.l, padding: spacing.md, minHeight: 82, justifyContent: 'center' },
  title: { ...typography.subtitle, color: colors.brand.surface, maxWidth: '65%' },
});
