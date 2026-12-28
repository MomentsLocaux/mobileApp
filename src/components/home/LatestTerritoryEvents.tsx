import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DateIcon } from '@/components/ui/ActionIcons';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { colors, spacing, typography } from '@/constants/theme';
import { EventsService } from '@/services/events.service';
import type { EventWithCreator } from '@/types/database';
import { getEventImageUrls, getEventLocationLabel } from '@/utils/event-card-display';
import { isHomeEventEligible } from '@/utils/home-feed';
import { CarouselPressLock, useHorizontalCarouselPressLock, usePressUnlessMoved } from '@/hooks/usePressUnlessMoved';

type Props = {
  ids: string[];
  pool: EventWithCreator[];
  now: Date;
  onSelect: (events: EventWithCreator[], index: number) => void;
};

function Thumbnail({ event, onOpen, single }: { onOpen: (event: EventWithCreator) => void; event: EventWithCreator; single: boolean }) {
  const uri = getEventImageUrls(event)[0];
  const [failed, setFailed] = useState<string>();
  const openPress = usePressUnlessMoved(() => onOpen(event));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[event.title, getEventLocationLabel(event)].filter(Boolean).join(', ')}
      onPress={openPress.onPress}
      onPressIn={openPress.onPressIn}
      onTouchMove={openPress.onTouchMove}
      style={({ pressed }) => [styles.item, single && styles.single, pressed && styles.pressed]}
    >
      <View style={styles.ring}>
        {uri && uri !== failed ? (
          <EventCoverImage uri={uri} recyclingKey={event.id} variant="list" style={styles.photo}
            onError={() => setFailed(uri)} />
        ) : (
          <View style={styles.photo}><DateIcon size={23} color={colors.brand.text} /></View>
        )}
      </View>
      {single ? (
        <View style={styles.copy}>
          <Text style={styles.muted}>Nouvelle publication</Text>
          <Text numberOfLines={2} style={styles.title}>{event.title}</Text>
        </View>
      ) : <Text numberOfLines={2} style={styles.caption}>{event.title}</Text>}
    </Pressable>
  );
}

export function LatestTerritoryEvents({ ids, pool, now, onSelect }: Props) {
  // Both lists come from the overview, newest publication first. The radar pool is capped.
  const ordered = [...new Set(ids)].slice(0, 8);
  const local = new Map(pool.map(event => [event.id, event]));
  const missing = ordered.filter(id => !local.has(id)).join(',');
  const [extra, setExtra] = useState<{ key: string; events: EventWithCreator[] }>();
  const carouselLock = useHorizontalCarouselPressLock();
  useEffect(() => {
    if (!missing) return;
    let active = true;
    void EventsService.getEventsByIds(missing.split(',')).then(events => {
      if (active) setExtra({ key: missing, events });
    }).catch(() => {
      // A partial strip is preferable to blocking discovery.
      if (active) setExtra(undefined);
    });
    return () => { active = false; };
  }, [missing]);

  if (extra?.key === missing) {
    for (const event of extra.events) local.set(event.id, event);
  }
  const events = ordered.flatMap(id => {
    const event = local.get(id);
    return event && isHomeEventEligible(event, now) ? [event] : [];
  });
  if (!events.length) return null;
  const onOpen = (event: EventWithCreator) => onSelect(events, events.indexOf(event));
  if (events.length === 1) return <Thumbnail single event={events[0]} onOpen={onOpen} />;
  return (
    <View style={styles.strip}>
      <Text accessibilityRole="header" style={[styles.title, styles.inset]}>Dernières publications</Text>
      <CarouselPressLock lockedRef={carouselLock.lockedRef}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.list} {...carouselLock.handlers}>
          {events.map(event => <Thumbnail single={false} key={event.id} event={event} onOpen={onOpen} />)}
        </ScrollView>
      </CarouselPressLock>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { gap: spacing.sm },
  title: { ...typography.label, color: colors.brand.text },
  inset: { marginHorizontal: spacing.l },
  list: { paddingHorizontal: spacing.md, gap: spacing.sm },
  item: { width: 78, alignItems: 'center', gap: 5 },
  single: { width: 'auto', marginHorizontal: spacing.l, flexDirection: 'row', gap: spacing.sm },
  copy: { flex: 1, gap: 2 },
  muted: { ...typography.caption, color: colors.brand.textSecondary },
  pressed: { opacity: 0.7 },
  ring: { borderWidth: 2, borderColor: colors.brand.secondary, borderRadius: 34, padding: 3 },
  photo: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.brand.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  caption: { ...typography.caption, fontFamily: typography.label.fontFamily, fontWeight: '600', textAlign: 'center', color: colors.brand.text },
});
