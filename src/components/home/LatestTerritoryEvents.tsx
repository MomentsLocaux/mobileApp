import { PublicationThumbnail, thumbnailStyles } from './PublicationThumbnail';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '@/constants/theme';
import { getCategoryColor } from '@/constants/categories';
import { pickCategoryMetaSlug } from '@/constants/category-visuals';
import { useTaxonomyStore } from '@/store/taxonomyStore';
import { useDiscoveryViews } from '@/store/discoveryViews';
import { EventsService } from '@/services/events.service';
import type { EventWithCreator } from '@/types/database';
import { isHomeEventEligible } from '@/utils/home-feed';
import { DAY, PAGE_SIZE, publicationSubtitle, type Publication } from '@/utils/publications';
import { CarouselPressLock, useHorizontalCarouselPressLock } from '@/hooks/usePressUnlessMoved';
import { useMomentPress } from '@/components/search/useMomentPress';

type Props = {
  ready: boolean;
  rows: Publication[];
  since: string | null;
  now: Date;
  error?: boolean;
  onRetry: () => void;
  onAll: () => void;
  widen?: () => void;
  isHearted: (id: string) => boolean;
  onSelect: (events: EventWithCreator[], index: number, remaining: string[]) => void;
};

function Thumbnail({
  event,
  onOpen,
  seen,
  liked,
  fresh,
}: {
  event: EventWithCreator;
  onOpen: () => void;
  seen: boolean;
  liked: boolean;
  fresh: boolean;
}) {
  const categories = useTaxonomyStore((s) => s.categoriesMap);
  const color = getCategoryColor(
    event.category && categories[event.category]
      ? event.category
      : pickCategoryMetaSlug(event.category_meta) || event.category || '',
  );
  const { handlers, outline } = useMomentPress(event, onOpen, 36, color);
  return <PublicationThumbnail {...{ event, color, seen, liked, fresh, handlers, outline }} />;
}

export function LatestTerritoryEvents({
  rows,
  ready,
  now,
  onSelect,
  since,
  onAll,
  widen,
  error,
  onRetry,
  isHearted,
}: Props) {
  const views = useDiscoveryViews();
  const carousel = useHorizontalCarouselPressLock();
  const key = rows
    .slice(0, PAGE_SIZE)
    .map((row) => row.id)
    .join(',');
  const [attempt, retryCards] = useState(0);
  const [page, setPage] = useState<{ key: string; events: EventWithCreator[]; failed?: boolean }>();
  useEffect(() => {
    if (!key) return;
    let active = true;
    const ids = key.split(',');
    void EventsService.getEventsByIds(ids)
      .then((items) => {
        const byId = new Map(items.map((item) => [item.id, item]));
        if (active) setPage({ key, events: ids.flatMap((id) => byId.get(id) ?? []) });
      })
      .catch(() => {
        if (active) setPage(previous => ({ key, events: previous?.events ?? [], failed: true }));
      });
    return () => {
      active = false;
    };
  }, [key, attempt]);
  // Retain matching cards during refresh, never a hidden or out-of-area item.
  const cards = new Map(page?.events.map(item => [item.id, item]));
  const events = rows.slice(0, PAGE_SIZE).flatMap(row => {
    const item = cards.get(row.id);
    return item && isHomeEventEligible(item, now) ? [item] : [];
  });
  const retry = error || (page?.key === key && page.failed);
  const loading = !ready || (!!key && page?.key !== key);
  const action = retry
    ? () => {
        retryCards((n) => n + 1);
        onRetry();
      }
    : (widen ?? onAll);
  return (
    <View style={styles.strip}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={styles.title}>
            Quoi de neuf ?
          </Text>
          <Text style={styles.subtitle}>
            {events.length
              ? publicationSubtitle(rows, views, since)
              : loading
                ? 'Recherche des nouveautés…'
                : retry
                  ? 'Chargement impossible'
                  : 'Aucune nouvelle sortie dans cette zone'}
          </Text>
        </View>
        <Pressable style={styles.link} accessibilityRole="button" onPress={onAll}>
          <Text style={styles.linkText}>Tout voir ›</Text>
        </Pressable>
      </View>
      {events.length ? (
        <CarouselPressLock lockedRef={carousel.lockedRef}>
          <ScrollView
            horizontal
            directionalLockEnabled
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.list}
            {...carousel.handlers}
          >
            {events.map((item, index) => (
              <Thumbnail
                key={item.id}
                event={item}
                seen={!!views[item.id]}
                liked={isHearted(item.id)}
                fresh={now.getTime() - Date.parse(item.published_at || '') < DAY}
                onOpen={() =>
                  onSelect(
                    events,
                    index,
                    rows.slice(PAGE_SIZE).map((row) => row.id),
                  )
                }
              />
            ))}
          </ScrollView>
        </CarouselPressLock>
      ) : loading ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.placeholder}>
          {[0, 1, 2, 3, 4].map(n => (
            <View key={n} style={styles.item}>
              <View style={[styles.ring, styles.bone]} />
              <View style={[styles.line, styles.bone]} />
            </View>
          ))}
        </View>
      ) : (
          <Pressable accessibilityRole="button" onPress={action} style={styles.empty}>
            <Text style={styles.linkText}>
              {retry ? 'Réessayer' : widen ? 'Élargir la zone' : 'Explorer les sorties'}
            </Text>
          </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { gap: spacing.sm },
  placeholder: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.md, height: 134, overflow: 'hidden' },
  bone: { backgroundColor: colors.brand.surfaceMuted },
  line: { marginTop: 14, height: 12, width: 68, borderRadius: 6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: spacing.l, minHeight: 58 },
  title: { ...typography.h4, color: colors.brand.ink },
  subtitle: { ...typography.caption, color: colors.brand.textSecondary, marginTop: 3 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { ...typography.label, color: colors.primary[700] },
  empty: {
    alignSelf: 'flex-start',
    marginLeft: spacing.l,
    padding: 12,
    backgroundColor: colors.brand.surfaceMuted,
    borderRadius: 22,
  },
  list: { paddingHorizontal: spacing.md, gap: spacing.sm },
  item: thumbnailStyles.item,
  ring: thumbnailStyles.ring,
});
