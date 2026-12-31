import React from 'react';
import { ListAd } from '@/components/ads/AdCard';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { DiscoveryEventCard, type DiscoveryEventCardProps } from './DiscoveryEventCard';
import { colors, spacing, typography } from '@/constants/theme';
import { getDistanceText } from '@/utils/sort-events';
import { sharePublishedEvent } from '@/utils/event-share';
import type { EventWithCreator } from '@/types/database';
import { BrandLogoSpinner } from '@/components/ui/BrandLogoSpinner';

type Props = Pick<DiscoveryEventCardProps, 'onOpen' | 'onToggleHeart'> & {
  adsActive: boolean;
  events: EventWithCreator[];
  center: Parameters<typeof getDistanceText>[2];
  liked: (id: string) => boolean;
  loading: boolean;
  error: string | null;
  retry: () => void;
  inset: number;
  sort: React.ReactNode;
  revision: number;
};

export function DiscoveryList({
  events,
  adsActive,
  center,
  liked,
  loading,
  error,
  retry,
  inset,
  sort,
  revision,
  ...actions
}: Props) {
  return (
    <View style={styles.root}>
      <View style={styles.row}>
        <Text style={styles.title} accessibilityLiveRegion="polite">
          {loading && !events.length ? 'Recherche…' : events.length + (events.length === 1 ? ' sortie affichée' : ' sorties affichées')}
        </Text>
        {sort}
      </View>
      {error && (
        <Pressable onPress={retry} accessibilityRole="button" style={styles.message}>
          <Text style={styles.title}>{error} · Réessayer</Text>
        </Pressable>
      )}
      <FlatList
        key={revision}
        data={events}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: inset, gap: spacing.lg }}
        initialNumToRender={4}
        windowSize={5}
        ListEmptyComponent={
          loading ? (
            <BrandLogoSpinner size={48} accessibilityLabel="Recherche en cours" />
          ) : !error ? (
            <Text style={styles.message}>Aucune sortie ici. Essaie une autre date ou élargis la zone.</Text>
          ) : null
        }
        renderItem={({ item, index }) => {
          const point = typeof item.location === 'object' ? item.location?.coordinates : undefined;
          const lat = point?.[1] ?? item.latitude;
          const lon = point?.[0] ?? item.longitude;
          return (
            <View style={styles.result}>
              <DiscoveryEventCard
                {...actions}
                event={item}
                liked={liked(item.id)}
                onShare={sharePublishedEvent}
                distance={
                  typeof lat === 'number' && typeof lon === 'number' ? getDistanceText(lat, lon, center) : null
                }
              />
              <ListAd active={adsActive} index={index} total={events.length} />
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: spacing.md, backgroundColor: colors.brand.page },
  result: { gap: spacing.lg },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  title: { ...typography.subtitle, color: colors.brand.text },
  message: { ...typography.body, color: colors.brand.textSecondary, padding: spacing.md },
});
