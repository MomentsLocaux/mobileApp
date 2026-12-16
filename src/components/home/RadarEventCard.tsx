import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { EventHeartButton } from '@/components/events/EventHeartButton';
import { EventShareButton } from '@/components/events/EventShareButton';
import { colors, spacing, typography } from '@/constants/theme';
import { getEventImageUrls, getEventLocationLabel, getEventPriceLabel, isMeaningfulPriceLabel } from '@/utils/event-card-display';
import { getEventCardDateStamp } from '@/utils/event-card-meta';
import { prefetchEventMedia } from '@/utils/prefetch-event-media';
import { sharePublishedEvent } from '@/utils/event-share';
import { HomeEventCard } from './HomeEventCard';

type Props = React.ComponentProps<typeof HomeEventCard> & { featured: boolean };

export function RadarEventCard({ featured, ...props }: Props) {
  const { event, reason, distanceLabel, hearted, pending, onPress, onToggleHeart } = props;
  const cover = getEventImageUrls(event)[0];
  const [failed, setFailed] = useState<string | null>(null);
  if (!cover || failed === cover) return <HomeEventCard {...props} />;

  const stamp = getEventCardDateStamp(event);
  const date = stamp.kind === 'time'
    ? [stamp.primary, stamp.secondary].filter(Boolean).join(' · ')
    : stamp.label;
  const location = [getEventLocationLabel(event), distanceLabel].filter(Boolean).join(' · ');
  const price = getEventPriceLabel(event);
  const badge = featured ? 'La sortie du jour' : reason;
  const when = [date, isMeaningfulPriceLabel(price) ? price : null].filter(Boolean).join(' · ');
  return (
    <View style={styles.card}>
      <View style={styles.photo}>
        <Pressable accessible={false} onPress={onPress} style={StyleSheet.absoluteFill}>
          <EventCoverImage uri={cover} recyclingKey={`${event.id}:${cover}`} variant="list"
            style={StyleSheet.absoluteFill} onError={() => setFailed(cover)} />
        </Pressable>
        {badge ? <View pointerEvents="none" style={styles.ribbon}><Text style={styles.badge} numberOfLines={1}>{badge}</Text></View> : null}
        <View style={styles.actions}>
          <EventShareButton compact onPress={() => { void sharePublishedEvent(event); }} accessibilityLabel={`Partager ${event.title}`} />
          <EventHeartButton style={styles.heart} active={hearted} disabled={pending} onPress={onToggleHeart}
            accessibilityLabel={`${hearted ? 'Ne plus aimer' : 'Aimer'} ${event.title}`} />
        </View>
      </View>
      <Pressable accessibilityRole="button"
        accessibilityLabel={[badge, event.title, location, when].filter(Boolean).join('. ')}
        onPress={onPress} onPressIn={() => prefetchEventMedia(event, { priority: 'visible' })}
        style={styles.copy}>
        <Text style={styles.title} numberOfLines={2}>{event.title}</Text>
        {location ? <Text style={styles.meta} numberOfLines={1}>{location}</Text> : null}
        {when ? <Text style={styles.meta} numberOfLines={2}>{when}</Text> : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  photo: { aspectRatio: 1.8, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.brand.surfaceMuted },
  copy: { gap: 2, paddingRight: spacing.xs, minHeight: 44 },
  ribbon: {
    position: 'absolute', top: 12, left: 12, maxWidth: '54%', backgroundColor: colors.brand.page,
    borderRadius: 16, paddingHorizontal: 10, paddingVertical: 5,
  },
  badge: { ...typography.caption, fontFamily: typography.label.fontFamily, fontWeight: '600', color: colors.brand.text },
  title: { ...typography.h5, fontFamily: typography.h2.fontFamily, fontWeight: '700', color: colors.brand.text },
  meta: { ...typography.bodySmall, fontFamily: typography.subtitle.fontFamily, fontWeight: '500', color: colors.brand.textSecondary },
  heart: { backgroundColor: colors.brand.surface, borderRadius: 24 },
  actions: { position: 'absolute', top: spacing.sm, right: spacing.sm, alignItems: 'center', flexDirection: 'row', gap: 10 },
});
