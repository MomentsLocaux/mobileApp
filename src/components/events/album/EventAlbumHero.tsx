import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { DateIcon, LocationIcon } from '@/components/ui/ActionIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { EventCoverPlaceholder } from '@/components/events/EventCoverPlaceholder';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { getCategoryColor, getCategoryLabel } from '@/constants/categories';
import { borderRadius, colors, spacing, typography } from '@/constants/theme';
import type { EventWithCreator } from '@/types/database';
import {
  formatEventAlbumCountdown,
  type EventAlbumLifecycle,
  type EventAlbumLifecycleConfig,
} from '@/utils/event-album-lifecycle';
import { formatDetailDateChip } from '@/utils/event-detail-presentation';

export type EventAlbumHeroPerson = {
  id: string;
  name: string;
  avatarUrl: string | null;
};

type Props = {
  event: EventWithCreator;
  lifecycle: EventAlbumLifecycle;
  config: EventAlbumLifecycleConfig;
  people?: EventAlbumHeroPerson[];
  peopleCount?: number;
};

export function EventAlbumHero({
  event,
  lifecycle,
  config,
  people = [],
  peopleCount,
}: Props) {
  const { height: screenHeight } = useWindowDimensions();
  const height = Math.max(168, Math.min(205, Math.round(screenHeight * 0.24)));
  const categoryLabel = getCategoryLabel(event.category || '', event.category_meta);
  const categoryColor = getCategoryColor(event.category || '');
  const dateLabel = formatDetailDateChip(event.starts_at, event.ends_at);
  const countdown = config.showCountdown ? formatEventAlbumCountdown(event) : null;
  const place = [event.venue_name, event.city].filter(Boolean).join(' · ');
  const visiblePeople = people.slice(0, 3);
  const totalPeople = Math.max(peopleCount || 0, people.length);
  const overflowPeople = Math.max(0, totalPeople - visiblePeople.length);

  return (
    <View style={styles.shell}>
    <View style={[styles.clip, { height }]}>
      <View style={StyleSheet.absoluteFill}>
        {event.cover_url ? (
          <EventCoverImage
            uri={event.cover_url}
            variant="detail"
            recyclingKey={`album-hero-${event.id}`}
            style={StyleSheet.absoluteFill}
          />
        ) : (
          <EventCoverPlaceholder
            category={event.category}
            height={height}
            style={StyleSheet.absoluteFill}
          />
        )}
      </View>

      <LinearGradient
        colors={['rgba(26,51,41,0.02)', 'rgba(26,51,41,0.18)', 'rgba(12,24,19,0.88)']}
        locations={[0, 0.42, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View style={styles.content}>
        <View style={styles.badges}>
          {categoryLabel ? (
            <View style={[styles.categoryBadge, { backgroundColor: categoryColor }]}>
              <Text style={styles.categoryText}>{categoryLabel}</Text>
            </View>
          ) : null}
          {config.badge ? (
            <View style={styles.lifecycleBadge}>
              {config.showLiveIndicator ? <View style={styles.liveDot} /> : null}
              <Text style={styles.lifecycleText}>{config.badge}</Text>
            </View>
          ) : null}
          {countdown ? (
            <View style={styles.countdownBadge}>
              <Text style={styles.countdownText}>{countdown}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.bottom}>
          <View style={styles.bottomRow}>
            <View style={styles.bottomCopy}>
              <Text style={styles.title} numberOfLines={2}>
                {event.title}
              </Text>
              {place ? (
                <View style={styles.metaRow}>
                  <LocationIcon size={15} color={colors.neutral[0]} />
                  <Text style={styles.metaText} numberOfLines={1}>
                    {place}
                  </Text>
                </View>
              ) : null}
              {dateLabel ? (
                <View style={styles.metaRow}>
                  <DateIcon size={15} color={colors.neutral[0]} />
                  <Text style={styles.metaText} numberOfLines={1}>
                    {dateLabel}
                  </Text>
                </View>
              ) : null}
              {lifecycle === 'completed' ? (
                <Text style={styles.contextText}>Revis les photos et souvenirs de ce moment.</Text>
              ) : null}
            </View>

            {visiblePeople.length > 0 ? (
              <View style={styles.peopleBlock} accessibilityLabel={`${totalPeople} personnes`}>
                <View style={styles.avatarStack}>
                  {visiblePeople.map((person, index) => (
                    <View
                      key={person.id}
                      style={[styles.avatarWrap, { marginLeft: index === 0 ? 0 : -10, zIndex: index + 1 }]}
                    >
                      <UserAvatar uri={person.avatarUrl} name={person.name} size={28} />
                    </View>
                  ))}
                  {overflowPeople > 0 ? (
                    <View style={[styles.avatarWrap, styles.overflowBadge, { marginLeft: -10 }]}>
                      <Text style={styles.overflowText}>+{overflowPeople}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.peopleCount}>
                  {totalPeople} participant{totalPeople > 1 ? 's' : ''}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    backgroundColor: colors.brand.surface,
  },
  clip: {
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    backgroundColor: colors.brand.ink,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  categoryBadge: {
    minHeight: 30,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  categoryText: {
    ...typography.caption,
    color: colors.neutral[0],
    fontWeight: '800',
  },
  lifecycleBadge: {
    minHeight: 30,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(244,251,246,0.92)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lifecycleText: {
    ...typography.caption,
    color: colors.brand.text,
    fontWeight: '800',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.brand.error,
  },
  countdownBadge: {
    minHeight: 30,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    backgroundColor: colors.brand.secondary,
  },
  countdownText: {
    ...typography.caption,
    color: colors.brand.onAccent,
    fontWeight: '800',
  },
  bottom: {
    gap: 4,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  bottomCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  title: {
    ...typography.h3,
    color: colors.neutral[0],
    fontWeight: '800',
    textShadowColor: 'rgba(0,0,0,0.28)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  metaText: {
    ...typography.bodySmall,
    color: colors.neutral[0],
    fontWeight: '600',
    flexShrink: 1,
  },
  contextText: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.88)',
    marginTop: 2,
  },
  peopleBlock: {
    alignItems: 'flex-end',
    gap: 4,
    paddingBottom: 2,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrap: {
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.92)',
    borderRadius: 16,
    overflow: 'hidden',
  },
  overflowBadge: {
    minWidth: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(26,51,41,0.82)',
  },
  overflowText: {
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '800',
    color: colors.neutral[0],
  },
  peopleCount: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.92)',
    fontWeight: '700',
  },
});
