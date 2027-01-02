import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, typography } from '@/constants/theme';
import type { EventWithCreator } from '@/types/database';
import { DateIcon, HeartIcon } from '@/components/ui/ActionIcons';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { getEventImageUrls, getEventLocationLabel } from '@/utils/event-card-display';

export function PublicationThumbnail({ event, color, seen, liked, fresh, handlers, outline }: {
  event: EventWithCreator;
  color: string;
  seen: boolean;
  liked: boolean;
  fresh: boolean;
  handlers?: React.ComponentProps<typeof Pressable>;
  outline?: React.ReactNode;
}) {
  const uri = getEventImageUrls(event)[0];
  const [failed, setFailed] = useState<string>();
  const place = getEventLocationLabel(event);
  return (
    <Pressable
      {...handlers}
      accessibilityRole="button"
      accessibilityLabel={[
        event.title,
        place,
        seen ? 'Déjà consulté' : 'À découvrir',
        liked ? 'En favori' : '',
      ]
        .filter(Boolean)
        .join(', ')}
      accessibilityHint="Appui long pour masquer ce moment."
      style={styles.item}
    >
      <View
        style={[styles.ring, { borderColor: seen ? colors.brand.line : color, borderWidth: seen ? 1 : 3 }]}
      >
        {uri && uri !== failed ? (
          <EventCoverImage
            uri={uri}
            recyclingKey={event.id}
            variant="list"
            style={styles.photo}
            onError={() => setFailed(uri)}
          />
        ) : (
          <View style={styles.photo}>
            <DateIcon size={22} color={colors.brand.ink} />
          </View>
        )}
        {outline}
        {liked && (
          <View style={styles.heart}>
            <HeartIcon size={14} color={colors.brand.error} fill={colors.brand.error} />
          </View>
        )}
        {fresh && !seen && (
          <Text style={styles.badge} maxFontSizeMultiplier={1.2}>
            Nouveau
          </Text>
        )}
      </View>
      <Text style={styles.caption} numberOfLines={2}>
        {event.title}
      </Text>
      {!!place && (
        <Text style={styles.place} numberOfLines={1}>
          {place}
        </Text>
      )}
    </Pressable>
  );
}

export const thumbnailStyles = StyleSheet.create({
  item: { minHeight: 134, width: 88, alignItems: 'center' },
  ring: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  photo: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.brand.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heart: {
    position: 'absolute',
    right: -4,
    top: 0,
    padding: 4,
    borderRadius: 13,
    backgroundColor: colors.brand.surface,
  },
  badge: {
    ...typography.caption,
    position: 'absolute',
    bottom: -6,
    fontSize: 10,
    lineHeight: 15,
    color: colors.brand.surface,
    backgroundColor: colors.brand.forest,
    borderRadius: 8,
    overflow: 'hidden',
    paddingHorizontal: 6,
  },
  caption: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.brand.text,
    textAlign: 'center',
    marginTop: 10,
  },
  place: { ...typography.caption, color: colors.brand.textSecondary, textAlign: 'center' },
});

const styles = thumbnailStyles;
