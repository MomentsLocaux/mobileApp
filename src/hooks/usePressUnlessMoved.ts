import { useCallback, useMemo, useRef } from 'react';
import type { GestureResponderEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useCarouselPressLock } from '@/hooks/CarouselPressLock';
import {
  readPressPoint,
  shouldIgnorePressAfterMove,
  type PressPoint,
} from '@/utils/press-after-move';

export { CarouselPressLock } from '@/hooks/CarouselPressLock';

/** Horizontal carousels set this while dragging so the release is never treated as a tap. */
export function useHorizontalCarouselPressLock() {
  const lockedRef = useRef(false);
  const unlockTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handlers = useMemo(() => {
    const clearUnlockTimer = () => {
      if (!unlockTimer.current) return;
      clearTimeout(unlockTimer.current);
      unlockTimer.current = null;
    };
    return {
      onScrollBeginDrag: (_event?: NativeSyntheticEvent<NativeScrollEvent>) => {
        clearUnlockTimer();
        lockedRef.current = true;
      },
      onScrollEndDrag: (_event?: NativeSyntheticEvent<NativeScrollEvent>) => {
        clearUnlockTimer();
        // The card press is released with the finger, often before scroll settles.
        unlockTimer.current = setTimeout(() => {
          lockedRef.current = false;
          unlockTimer.current = null;
        }, 80);
      },
      onMomentumScrollEnd: (_event?: NativeSyntheticEvent<NativeScrollEvent>) => {
        clearUnlockTimer();
        lockedRef.current = false;
      },
    };
  }, []);

  return { lockedRef, handlers };
}

/** Press handlers that ignore the tap which ends a horizontal swipe. */
export function usePressUnlessMoved(onPress: () => void, onLongPress?: () => void) {
  const startRef = useRef<PressPoint | null>(null);
  const movedRef = useRef(false);
  const onPressRef = useRef(onPress);
  const carouselLock = useCarouselPressLock();
  onPressRef.current = onPress;

  const markMovedIfNeeded = useCallback((event: GestureResponderEvent) => {
    if (movedRef.current) return true;
    if (shouldIgnorePressAfterMove({
      start: startRef.current,
      end: readPressPoint(event),
    })) {
      movedRef.current = true;
    }
    return movedRef.current;
  }, []);

  const onPressIn = useCallback((event: GestureResponderEvent) => {
    startRef.current = readPressPoint(event);
    movedRef.current = false;
  }, []);

  const handlePress = useCallback((event: GestureResponderEvent) => {
    const start = startRef.current;
    const moved = movedRef.current;
    startRef.current = null;
    movedRef.current = false;
    if (shouldIgnorePressAfterMove({
      carouselLocked: Boolean(carouselLock?.current),
      moved,
      start,
      end: readPressPoint(event),
    })) {
      return;
    }
    onPressRef.current();
  }, [carouselLock]);

  const handleLongPress = (event: GestureResponderEvent) => {
    markMovedIfNeeded(event);
    if (movedRef.current || carouselLock?.current) return;
    movedRef.current = true;
    onLongPress?.();
  };
  return { onPressIn, onTouchMove: markMovedIfNeeded, onPress: handlePress,
    onLongPress: onLongPress ? handleLongPress : undefined };

}
