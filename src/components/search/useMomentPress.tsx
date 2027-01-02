import React, { useRef } from 'react';
import { Animated, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { colors } from '@/constants/theme';
import { usePressUnlessMoved } from '@/hooks/usePressUnlessMoved';
import type { EventWithCreator } from '@/types/database';
import { prefetchEventMedia } from '@/utils/prefetch-event-media';
import { useHideMoment } from './HideMoment';

const HOLD_MS = 450;

export function useMomentPress(
  event: EventWithCreator,
  onOpen: (event: EventWithCreator) => void,
  radius: number,
  categoryColor: string,
  onHighlight?: (event: EventWithCreator) => void,
  screenOutline?: Animated.Value,
) {
  const hide = useHideMoment();
  const localOpacity = useRef(new Animated.Value(0)).current;
  const opacity = screenOutline ?? localOpacity;
  const active = useRef(false);
  const release = () => {
    if (!active.current) return;
    active.current = false;
    Animated.timing(opacity, { toValue: 0, duration: 130, useNativeDriver: true }).start();
  };
  const hold = hide?.confirm ?? onHighlight;
  const press = usePressUnlessMoved(
    () => onOpen(event),
    hold
      ? () => {
          hold(event);
          // The native dialog can take the responder before press-out reaches the image.
          release();
        }
      : undefined,
  );
  const handlers = {
    ...press,
    accessibilityActions: hide ? [{ name: 'hide', label: 'Masquer ce moment' }] : undefined,
    onAccessibilityAction: hide ? ({ nativeEvent }: { nativeEvent: { actionName: string } }) => {
      if (nativeEvent.actionName === 'hide') hide.confirm(event);
    } : undefined,
    delayLongPress: hide ? HOLD_MS : undefined,
    onPressIn: (touch: GestureResponderEvent) => {
      press.onPressIn(touch);
      if (hide) {
        active.current = true;
        opacity.setValue(0.65);
        Animated.timing(opacity, { toValue: 1, duration: HOLD_MS, useNativeDriver: true }).start();
      }
      prefetchEventMedia(event, { priority: 'visible' });
    },
    onTouchMove: (touch: GestureResponderEvent) => {
      if (press.onTouchMove(touch)) release();
    },
    onPressOut: release,
  };
  const outline = hide && !screenOutline ? (
    <MomentOutline opacity={opacity} radius={radius} categoryColor={categoryColor} />
  ) : null;
  return { handlers, outline, hide };
}

export function MomentOutline({ opacity, radius, categoryColor }: {
  opacity: Animated.Value | Animated.AnimatedInterpolation<number>;
  radius: number;
  categoryColor: string;
}) {
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.outline,
        { opacity, borderRadius: radius, borderColor: categoryColor, backgroundColor: categoryColor + '12' },
      ]}
    >
      <View style={[styles.inner, { borderRadius: Math.max(0, radius - 3) }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  outline: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 3,
  },
  inner: { flex: 1, borderWidth: 1.5, borderColor: colors.brand.surface },
});
