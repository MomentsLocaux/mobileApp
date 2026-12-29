import { WidgetArt } from './WidgetArt';
import type { FriendHint } from '@/utils/home-friends';
import { FriendHintLine } from './FriendHintLine';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { RadarEventCard } from './RadarEventCard';
import { DiscoveryLoadingState } from '@/components/ui/DiscoveryLoadingState';
import { HomeMapAction } from './HomeMapAction';
import { DISCOVERY_MIN_RADIUS_KM, DISCOVERY_RADIUS_STEP_KM, HOME_NEARBY_MAX_RADIUS_KM } from '@/constants/filters';
import { colors, spacing, typography } from '@/constants/theme';
import type { EventWithCreator } from '@/types/database';
import { emptyHomeSlotCopy, mapMomentsCta, type HomeTimeSlot } from '@/utils/home-feed';
import { HomeEventCard } from './HomeEventCard';
import { CarouselPressLock, useHorizontalCarouselPressLock } from '@/hooks/usePressUnlessMoved';
import { HomeTimeSelector } from './HomeTimeSelector';

type Props = {
  hints?: Record<string, FriendHint>;
  radar?: boolean;
  dated?: boolean;
  footer?: React.ReactNode;
  slot: HomeTimeSlot;
  events: EventWithCreator[];
  totalCount: number;
  complete: boolean;
  loading: boolean;
  error: string | null;
  zoneLabel: string;
  radiusKm: number;
  onRadiusChange: (radiusKm: number) => void;
  reasonFor: (event: EventWithCreator) => string | null;
  pendingHearts: ReadonlySet<string>;
  onRetry: () => void;
  distanceLabelFor: (event: EventWithCreator) => string | null;
  isHearted: (eventId: string) => boolean;
  canWiden: boolean;
  alternative?: { key: HomeTimeSlot; label: string; count: number } | null;
  widerRadius?: number | null;
  widerCount?: string;
  showNextDays: boolean;
  onSlotChange: (slot: HomeTimeSlot) => void;
  onPressEvent: (event: EventWithCreator) => void;
  onToggleHeart: (event: EventWithCreator) => void;
  onOpenMap: () => void;
  onWiden: () => void;
  onNextDays: () => void;
};

export function NearbyMomentsSection({
  radar = false,
  footer, hints,
  dated, slot,
  events,
  totalCount, complete, loading, error, zoneLabel, radiusKm, onRadiusChange, reasonFor, pendingHearts, onRetry,
  distanceLabelFor,
  isHearted,
  canWiden,
  showNextDays, alternative, widerRadius, widerCount,
  onSlotChange,
  onPressEvent,
  onToggleHeart,
  onOpenMap,
  onWiden,
  onNextDays,
}: Props) {
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const carouselLock = useHorizontalCarouselPressLock();
  const Card = radar ? RadarEventCard : HomeEventCard;
  const cardWidth = radar ? width - (events.length > 1 ? 52 : 40) : Math.min(320, Math.max(240, width - 72));
  return (
    <View style={[styles.section, radar && styles.radar]}>
      {radar ? (
        <View style={styles.radarHeader}>
          <WidgetArt id="nearby" mode="header" />
          <Text style={styles.radarTitle} accessibilityRole="header">Où sortir ?</Text>
          <HomeMapAction accessibilityLabel={mapMomentsCta(totalCount, complete)} onPress={onOpenMap} />
        </View>
      ) : (
        <>
          <Text style={styles.title}>Autour de toi</Text>
          <View style={styles.radiusRow}>
            <Text style={styles.zone}>{zoneLabel}</Text>
            <View style={styles.radiusControls}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Réduire le rayon"
                disabled={radiusKm <= DISCOVERY_MIN_RADIUS_KM}
                onPress={() => onRadiusChange(radiusKm - DISCOVERY_RADIUS_STEP_KM)}
                style={[styles.radiusButton, radiusKm <= DISCOVERY_MIN_RADIUS_KM && styles.radiusButtonDisabled]}
              >
                <Text style={styles.radiusButtonLabel}>−</Text>
              </Pressable>
              <Text style={styles.radiusValue}>{radiusKm} km</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Augmenter le rayon"
                disabled={radiusKm >= HOME_NEARBY_MAX_RADIUS_KM}
                onPress={() => onRadiusChange(radiusKm + DISCOVERY_RADIUS_STEP_KM)}
                style={[styles.radiusButton, radiusKm >= HOME_NEARBY_MAX_RADIUS_KM && styles.radiusButtonDisabled]}
              >
                <Text style={styles.radiusButtonLabel}>+</Text>
              </Pressable>
            </View>
          </View>
        </>
      )}
      {!dated && <HomeTimeSelector radar={radar} value={slot} onChange={onSlotChange} />}
      {error ? <View style={styles.empty}><Text style={styles.zone}>{error}</Text><Pressable accessibilityRole="button" onPress={onRetry} style={styles.secondary}><Text style={styles.secondaryLabel}>Réessayer</Text></Pressable></View> : null}
      {loading && events.length === 0 ? <DiscoveryLoadingState title="On regarde autour de toi" subtitle="On prépare quelques idées de sortie." /> : events.length > 0 ? (
        <CarouselPressLock lockedRef={carouselLock.lockedRef}>
          <ScrollView
            horizontal
            nestedScrollEnabled
            snapToInterval={radar ? cardWidth + 12 : undefined}
            decelerationRate={radar ? 'fast' : 'normal'}
            onScroll={radar ? e => setPage(Math.max(0, Math.round(e.nativeEvent.contentOffset.x / (cardWidth + 12)))) : undefined}
            scrollEventThrottle={64}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carousel}
            {...carouselLock.handlers}
          >
            {events.map((event, index) => (
              <View key={event.id} style={{ width: cardWidth }}>
                <Card
                  featured={!dated && index === 0 && (slot === 'now' || slot === 'tonight')}
                  event={event}
                  carousel
                  pairedActions
                  reason={dated ? null : reasonFor(event)}
                  pending={pendingHearts.has(event.id)}
                  distanceLabel={distanceLabelFor(event)}
                  hearted={isHearted(event.id)}
                  onPress={() => onPressEvent(event)}
                  onToggleHeart={() => onToggleHeart(event)}
                />
                <FriendHintLine hint={hints?.[event.id]} />
              </View>
            ))}
          </ScrollView>
        </CarouselPressLock>
      ) : !error ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{dated ? 'Aucune sortie annoncée pour cette date dans ce rayon.' : totalCount > 0 ? 'Ton moment pour cette période est dans ton agenda, juste au-dessus.' : emptyHomeSlotCopy(slot, complete)}</Text>
          <View style={styles.emptyActions}>
            {canWiden ? (
              <Pressable accessibilityRole="button" onPress={onWiden} style={styles.secondary}>
                <Text style={styles.secondaryLabel}>{widerRadius ? 'Explorer à ' + widerRadius + ' km' + (widerCount ? ' · ' + widerCount : '') : 'Élargir la zone'}</Text>
              </Pressable>
            ) : null}
            {alternative ? (
              <Pressable accessibilityRole="button" onPress={() => onSlotChange(alternative.key)} style={styles.secondary}>
                <Text style={styles.secondaryLabel}>{alternative.label} · {alternative.count}{complete ? '' : '+'}</Text>
              </Pressable>
            ) : showNextDays ? (
              <Pressable accessibilityRole="button" onPress={onNextDays} style={styles.secondary}>
                <Text style={styles.secondaryLabel}>Voir les prochains jours</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
      {radar && events.length > 1 ? (
        <View style={styles.dots}>
          {events.map((event, index) => (
            <View key={event.id} style={[styles.dot, index === Math.min(page, events.length - 1) && styles.currentDot]} />
          ))}
        </View>
      ) : null}
      {!radar ? (
        <View style={styles.cta}>
          <HomeMapAction
            variant="wide"
            label={mapMomentsCta(totalCount, complete)}
            accessibilityLabel={mapMomentsCta(totalCount, complete)}
            onPress={onOpenMap}
          />
        </View>
      ) : null}
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginRight: spacing.md, marginBottom: 4 },
  dot: { height: 7, width: 7, borderRadius: 5, backgroundColor: colors.brand.line },
  currentDot: { width: 13, backgroundColor: colors.brand.secondary },
  radar: { gap: spacing.xs, paddingLeft: spacing.l, paddingRight: 0 },
  radarHeader: { paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, gap: spacing.sm, flexDirection: 'row', alignItems: 'center', marginRight: spacing.l, minHeight: 44 },
  radarTitle: { ...typography.h4, fontFamily: typography.h2.fontFamily, fontWeight: '700', letterSpacing: -0.5, color: colors.brand.text, flex: 1 },
  section: {
    gap: spacing.sm,
    paddingLeft: spacing.lg,
  },
  zone: { ...typography.caption, color: colors.brand.textSecondary, flex: 1 },
  radiusRow: {
    marginRight: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  radiusControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  radiusButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.brand.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radiusButtonDisabled: { opacity: 0.4 },
  radiusButtonLabel: {
    ...typography.body,
    color: colors.brand.text,
    fontWeight: '700',
  },
  radiusValue: {
    ...typography.caption,
    color: colors.brand.text,
    fontWeight: '700',
    minWidth: 52,
    textAlign: 'center',
  },
  title: {
    ...typography.h4,
    color: colors.brand.text,
  },
  carousel: {
    gap: 12,
    paddingRight: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  cta: { marginRight: spacing.lg, marginTop: spacing.sm },
  empty: {
    marginRight: spacing.lg,
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  emptyTitle: {
    ...typography.body,
    color: colors.brand.text,
    fontWeight: '700',
  },
  emptyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  secondary: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.brand.surfaceMuted,
  },
  secondaryLabel: {
    ...typography.label,
    color: colors.brand.text,
  },
});
