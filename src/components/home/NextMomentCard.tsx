import { WidgetArt } from './WidgetArt';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AgendaIcon } from '@/components/ui/ActionIcons';
import { HomeMapAction } from './HomeMapAction';
import { colors, spacing, typography } from '@/constants/theme';
import type { EventWithCreator } from '@/types/database';
import { HomeEventCard } from './HomeEventCard';

type Props = {
  event: EventWithCreator;
  distanceLabel?: string | null;
  hearted: boolean;
  pending?: boolean;
  onPress: () => void;
  onToggleHeart: () => void;
  onOpenAgenda: () => void;
};

export function NextMomentCard({ event, distanceLabel, hearted, pending, onPress, onToggleHeart, onOpenAgenda }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
          <WidgetArt id="next" mode="header" />
        <Text style={styles.kicker}>Ton prochain moment</Text>
        <HomeMapAction icon={AgendaIcon} label="Agenda"
          accessibilityLabel="Ouvrir l’agenda à la date de ce moment" onPress={onOpenAgenda} />
      </View>
      <HomeEventCard
        carousel
        event={event}
        distanceLabel={distanceLabel}
        hearted={hearted}
        pending={pending}
        onPress={onPress}
        onToggleHeart={onToggleHeart}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: spacing.l },
  header: { paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: spacing.sm },
  kicker: { ...typography.h6, fontWeight: '700', color: colors.brand.text, flexShrink: 1 },
});
