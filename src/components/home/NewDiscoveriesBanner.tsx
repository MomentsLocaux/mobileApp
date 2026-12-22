import React from 'react';
import { StyleSheet, View } from 'react-native';
import { HomeMapAction } from './HomeMapAction';
import { spacing } from '@/constants/theme';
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
    <View style={styles.banner}>
      <HomeMapAction variant="wide" label={title} accessibilityLabel={title + '. Voir sur la carte.'} onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { marginHorizontal: spacing.l },
});
