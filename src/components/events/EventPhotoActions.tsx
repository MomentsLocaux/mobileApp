import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { BrandIcon } from '@/components/ui/BrandIcon';
import { colors } from '@/constants/theme';
import type { EventWithCreator } from '@/types/database';
import { mayShareEvent } from '@/utils/event-share-message';
import { EventHeartButton } from './EventHeartButton';

export type PhotoActionsProps = {
  event: EventWithCreator;
  liked: boolean;
  pending?: boolean;
  onShare?: (event: EventWithCreator) => void;
  onToggleHeart?: (event: EventWithCreator) => void;
  inline?: boolean;
  washScroll?: SharedValue<number>;
  washEnd?: SharedValue<number>;
  hapticsEnabled?: boolean;
};

// Two 44-point targets, an 8-point gap and 8 points of clearance on both sides.
export const PHOTO_ACTIONS_INSET = 112;

export function EventPhotoActions({
  event, liked, pending, onShare, onToggleHeart, inline, washScroll, washEnd, hapticsEnabled,
}: PhotoActionsProps) {
  const light = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(1, Math.max(0, (washScroll?.value ?? 0) / Math.max(1, washEnd?.value ?? 1))),
  }));
  const ink = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, (washScroll?.value ?? 0) / Math.max(1, washEnd?.value ?? 1))),
  }));
  return (
    <View pointerEvents="box-none" style={[styles.row, !inline && styles.overlay]}>
      {onShare && mayShareEvent(event) && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Partager ${event.title}`}
          activeOpacity={0.8}
          style={styles.target}
          onPress={press => {
            press.stopPropagation();
            onShare(event);
          }}
        >
          <Animated.View pointerEvents="none" style={[styles.disc, light]}>
            <BrandIcon name="share" size={22} color="#FFFFFF" fillColor="transparent" />
          </Animated.View>
          {washScroll && <Animated.View pointerEvents="none" style={ink}>
            <BrandIcon name="share" size={22} color={colors.brand.ink} fillColor="transparent" />
          </Animated.View>}
        </TouchableOpacity>
      )}
      {onToggleHeart && (
        <View style={styles.target}>
          <Animated.View pointerEvents="none" style={[styles.disc, light]} />
          <EventHeartButton
            appearance="overlay"
            active={liked}
            disabled={pending}
            hapticsEnabled={hapticsEnabled}
            washScroll={washScroll}
            washEnd={washEnd}
            onPress={() => onToggleHeart(event)}
            accessibilityLabel={`${liked ? 'Retirer des favoris' : 'Ajouter aux favoris'} · ${event.title}`}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  overlay: { position: 'absolute', top: 8, right: 8 },
  target: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  disc: {
    ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center',
    borderRadius: 22, backgroundColor: colors.brand.ink + '9E',
  },
});
