import React from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@/constants/theme';
import type { LocalPulse } from '@/utils/home-feed';
import { HomeMapAction } from './HomeMapAction';

type Props = {
  compact?: boolean;
  pulse: LocalPulse;
  complete: boolean;
  onExplore: () => void;
};

export function LocalPulseCard({ compact = false, pulse, complete, onExplore }: Props) {
  const detail = complete ? pulse.detail : `Au moins ${pulse.detail}`;
  return (
    <View style={compact ? styles.inset : styles.standalone}>
      <HomeMapAction
        variant="city"
        label={`Explorer ${pulse.city}`}
        detail={detail}
        accessibilityLabel={`Explorer ${pulse.city} sur la carte. ${detail}`}
        onPress={onExplore}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  inset: { marginRight: spacing.l, marginTop: spacing.xs },
  standalone: { marginHorizontal: spacing.lg },
});
