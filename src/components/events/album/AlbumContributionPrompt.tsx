import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Camera, Image as ImageIcon } from 'lucide-react-native';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { borderRadius, colors, shadows, spacing, typography } from '@/constants/theme';
import { haptics } from '@/utils/haptics';
import { uniqueImageUrls } from '@/utils/event-card-display';

type Props = {
  title: string;
  description: string;
  cta: string;
  thumbnailUrls?: string[];
  onPress: () => void;
  disabled?: boolean;
};

export function AlbumContributionPrompt({
  title,
  description,
  cta,
  thumbnailUrls = [],
  onPress,
  disabled = false,
}: Props) {
  const thumbnails = uniqueImageUrls(thumbnailUrls).slice(0, 3);

  return (
    <View style={styles.card}>
      <View style={styles.illustration} pointerEvents="none">
        {thumbnails.length ? (
          thumbnails.map((uri, index) => (
            <View
              key={`${uri}-${index}`}
              style={[
                styles.photoFrame,
                {
                  left: 10 + index * 14,
                  top: 10 + Math.abs(index - 1) * 5,
                  transform: [{ rotate: `${(index - 1) * 8}deg` }],
                  zIndex: index + 1,
                },
              ]}
            >
              <EventCoverImage
                uri={uri}
                variant="list"
                recyclingKey={`album-prompt-${uri}`}
                style={styles.photo}
              />
            </View>
          ))
        ) : (
          <>
            <View style={[styles.emptyPhoto, styles.emptyPhotoBack]} />
            <View style={[styles.emptyPhoto, styles.emptyPhotoFront]}>
              <ImageIcon size={28} color={colors.brand.secondary} />
            </View>
          </>
        )}
      </View>

      <View style={styles.copy}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
        <Pressable
          style={({ pressed }) => [
            styles.cta,
            disabled && styles.ctaDisabled,
            pressed && !disabled && styles.ctaPressed,
          ]}
          disabled={disabled}
          onPress={() => {
            haptics.selection();
            onPress();
          }}
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          accessibilityLabel={cta}
        >
          <Camera size={18} color={colors.brand.onAccent} />
          <Text style={styles.ctaText}>{cta}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.md,
    marginVertical: spacing.sm,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(124, 181, 24, 0.55)',
    backgroundColor: 'rgba(244,251,246,0.82)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  illustration: {
    width: 96,
    height: 92,
    position: 'relative',
  },
  photoFrame: {
    position: 'absolute',
    width: 60,
    height: 72,
    padding: 3,
    borderRadius: 10,
    backgroundColor: colors.brand.surface,
    ...shadows.sm,
  },
  photo: {
    width: '100%',
    height: '100%',
    borderRadius: 7,
  },
  emptyPhoto: {
    position: 'absolute',
    width: 64,
    height: 74,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: colors.brand.surface,
    ...shadows.sm,
  },
  emptyPhotoBack: {
    left: 22,
    top: 8,
    backgroundColor: colors.brand.surfaceMuted,
    transform: [{ rotate: '8deg' }],
  },
  emptyPhotoFront: {
    left: 7,
    top: 14,
    backgroundColor: colors.brand.surface,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-7deg' }],
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  title: {
    ...typography.h6,
    color: colors.brand.text,
    fontWeight: '800',
  },
  description: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    lineHeight: 17,
  },
  cta: {
    alignSelf: 'stretch',
    minHeight: 44,
    marginTop: 4,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.full,
    backgroundColor: colors.brand.secondary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  ctaPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.985 }],
  },
  ctaDisabled: {
    opacity: 0.55,
  },
  ctaText: {
    ...typography.bodySmall,
    color: colors.brand.onAccent,
    fontWeight: '800',
  },
});
