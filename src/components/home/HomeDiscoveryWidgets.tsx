import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { useHomeFeed } from '@/hooks/useHomeFeed';
import { countHomeSlotEvents, HOME_TIME_SLOTS } from '@/utils/home-feed';
import { colors, spacing, typography } from '@/constants/theme';
import { WidgetArt } from './WidgetArt';
import { HomeMapAction } from './HomeMapAction';

type Feed = ReturnType<typeof useHomeFeed>;
type IndicatorProps = {
  feed: Pick<
    Feed,
    'poolEvents' | 'poolLoading' | 'poolError' | 'refresh' | 'now' | 'complete' | 'applySlotToMap'
  >;
};
type ChallengeProps = { feed: Pick<Feed, 'poolEvents' | 'dayKey' | 'openEvent'> };

export function DailyIndicators({ feed }: IndicatorProps) {
  if (feed.poolError)
    return (
      <HomeMapAction
        label="Réessayer les indicateurs"
        accessibilityLabel="Réessayer les indicateurs"
        variant="wide"
        onPress={() => void feed.refresh()}
      />
    );
  return (
    <View style={styles.row}>
      {HOME_TIME_SLOTS.slice(0, 2).map(({ key, label }) => {
        const count = countHomeSlotEvents(feed.poolEvents, key, feed.now);
        const value = feed.poolLoading && !count ? '…' : String(count) + (feed.complete ? '' : '+');
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={label + ' · ' + value}
            style={styles.cell}
            onPress={() => feed.applySlotToMap(key)}
          >
            <WidgetArt id={key === 'now' ? 'today' : 'recent'} />
            <Text style={styles.number}>{value}</Text>
            <Text style={styles.caption}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function DiscoveryChallenge({ feed }: ChallengeProps) {
  if (!feed.poolEvents.length) return null;
  const event = feed.poolEvents[Math.floor(Date.parse(feed.dayKey) / 86400000) % feed.poolEvents.length];
  if (!event) return null;
  return (
    <Pressable style={styles.challenge} accessibilityRole="button" onPress={() => feed.openEvent(event)}>
      <WidgetArt id="challenges" mode="banner" />
      <Text style={styles.caption}>Défis locaux</Text>
      <Text style={styles.title}>Invite un proche à découvrir « {event.title} »</Text>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingHorizontal: spacing.l },
  cell: { flexGrow: 1, flexBasis: 120, minHeight: 138, padding: spacing.md, justifyContent: 'flex-end' },
  number: { ...typography.h2, color: colors.brand.surface },
  caption: { ...typography.label, color: colors.brand.surface },
  challenge: { marginHorizontal: spacing.l, padding: spacing.md, gap: spacing.xs },
  title: { ...typography.subtitle, color: colors.brand.surface, maxWidth: '70%' },
});
