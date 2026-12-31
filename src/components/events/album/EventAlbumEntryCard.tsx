import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Camera, ChevronRight, Images } from 'lucide-react-native';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { borderRadius, colors, shadows, spacing, typography } from '@/constants/theme';
import { haptics } from '@/utils/haptics';
import { uniqueImageUrls } from '@/utils/event-card-display';

type Props = {
  officialPhotoCount: number;
  communityPostCount: number;
  thumbnailUrls: string[];
  onPress: () => void;
};

function subtitleForCounts(officialPhotoCount: number, communityPostCount: number): string {
  const total = officialPhotoCount + communityPostCount;
  if (total === 0) return 'Photos, discussions et souvenirs : entre le premier.';
  if (communityPostCount === 0) {
    return 'Photos, discussions et personnes réunies autour de ce moment.';
  }
  const memoryLabel = communityPostCount === 1 ? 'souvenir déjà partagé' : 'souvenirs déjà partagés';
  return `${communityPostCount} ${memoryLabel}. Viens revivre ce moment.`;
}

export function EventAlbumEntryCard({
  officialPhotoCount,
  communityPostCount,
  thumbnailUrls,
  onPress,
}: Props) {
  const [failedUris, setFailedUris] = useState<string[]>([]);
  const thumbnails = useMemo(
    () => uniqueImageUrls(thumbnailUrls).filter((uri) => !failedUris.includes(uri)).slice(0, 3),
    [failedUris, thumbnailUrls],
  );
  const subtitle = subtitleForCounts(officialPhotoCount, communityPostCount);

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`Voir l’album du moment. ${subtitle}`}
    >
      <View style={styles.iconWrap}>
        {thumbnails.length ? (
          <View style={styles.thumbnailStack} pointerEvents="none">
            {thumbnails.map((uri, index) => (
              <View
                key={`${uri}-${index}`}
                style={[
                  styles.thumbnailFrame,
                  {
                    left: index * 12,
                    transform: [{ rotate: `${(index - 1) * 5}deg` }],
                    zIndex: index + 1,
                  },
                ]}
              >
                <EventCoverImage
                  uri={uri}
                  variant="list"
                  recyclingKey={`album-entry-${uri}`}
                  style={styles.thumbnail}
                  onError={() => {
                    setFailedUris((current) => (current.includes(uri) ? current : [...current, uri]));
                  }}
                />
              </View>
            ))}
          </View>
        ) : (
          <Images size={25} color={colors.brand.secondary} />
        )}
      </View>

      <View style={styles.copy}>
        <Text style={styles.title}>Voir l’album du moment</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>

      <View style={styles.chevron}>
        {communityPostCount === 0 && officialPhotoCount === 0 ? (
          <Camera size={17} color={colors.brand.secondary} />
        ) : null}
        <ChevronRight size={20} color={colors.brand.text} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 94,
    marginBottom: spacing.lg,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: 'rgba(124, 181, 24, 0.24)',
    backgroundColor: colors.brand.surfaceMuted,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    ...shadows.sm,
  },
  cardPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.99 }],
  },
  iconWrap: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.surface,
    overflow: 'visible',
  },
  thumbnailStack: {
    width: 56,
    height: 52,
    position: 'relative',
  },
  thumbnailFrame: {
    position: 'absolute',
    top: 5,
    width: 35,
    height: 43,
    padding: 2,
    borderRadius: 8,
    backgroundColor: colors.brand.surface,
    ...shadows.sm,
  },
  thumbnail: {
    width: '100%',
    height: '100%',
    borderRadius: 6,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  title: {
    ...typography.bodyBold,
    color: colors.brand.text,
  },
  subtitle: {
    ...typography.bodySmall,
    color: colors.brand.textSecondary,
    lineHeight: 18,
  },
  chevron: {
    minWidth: 28,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
});
