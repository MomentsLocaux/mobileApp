import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandIcon } from '@/components/ui/BrandIcon';
import { colors } from '@/constants/theme';
import { Motion } from '@/constants/motion';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { persistStorage } from '@/store/persistStorage';
import { haptics } from '@/utils/haptics';
import {
  CONTRIBUTION_FAB_POSITION_KEY,
  CONTRIBUTION_FAB_SIZE,
  clampContributionFabDragPosition,
  contributionFabInertiaVelocity,
  defaultContributionFabPosition,
  getContributionFabBounds,
  parseContributionFabStoredPosition,
  resolveContributionFabRelease,
  restoreContributionFabPosition,
  type ContributionFabStoredPosition,
} from '@/utils/contribution-fab';

type Props = {
  tabBarHeight: number;
  defaultSide?: 'left' | 'right';
  color: string;
  accessibilityLabel: string;
  onPress: () => void;
  hidden?: boolean;
};

let memoryPosition: ContributionFabStoredPosition | null = null;

export function ContributionFab({
  defaultSide,
  tabBarHeight,
  color,
  accessibilityLabel,
  onPress,
  hidden = false,
}: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;

  const bounds = useMemo(
    () =>
      getContributionFabBounds({
        defaultSide,
        width,
        height,
        topInset: insets.top,
        leftInset: insets.left,
        rightInset: insets.right,
        tabBarHeight,
      }),
    [defaultSide, height, insets.left, insets.right, insets.top, tabBarHeight, width],
  );
  const boundsRef = useRef(bounds);
  boundsRef.current = bounds;

  const initial = restoreContributionFabPosition(memoryPosition, bounds);
  const translateX = useSharedValue(initial.x);
  const translateY = useSharedValue(initial.y);
  const startX = useSharedValue(initial.x);
  const startY = useSharedValue(initial.y);
  const scale = useSharedValue(1);
  const dragging = useSharedValue(false);
  const minX = useSharedValue(bounds.minX);
  const maxX = useSharedValue(bounds.maxX);
  const minY = useSharedValue(bounds.minY);
  const maxY = useSharedValue(bounds.maxY);
  const peekMinX = useSharedValue(bounds.peekMinX);
  const peekMaxX = useSharedValue(bounds.peekMaxX);
  const screenWidth = useSharedValue(bounds.screenWidth);
  const peekedSV = useSharedValue(initial.peeked ? 1 : 0);
  const startedPeekedSV = useSharedValue(0);
  const startSideSV = useSharedValue(1);
  const reduceMotionSV = useSharedValue(reduceMotion);
  const hiddenSV = useSharedValue(hidden);
  const readySV = useSharedValue(memoryPosition != null);
  const [ready, setReady] = useState(memoryPosition != null);
  const [peeked, setPeeked] = useState(initial.peeked);

  const applyPosition = useCallback(
    (x: number, y: number, nextPeeked: boolean) => {
      translateX.value = x;
      translateY.value = y;
      peekedSV.value = nextPeeked ? 1 : 0;
      setPeeked(nextPeeked);
    },
    [peekedSV, translateX, translateY],
  );

  const persistPosition = useCallback((x: number, y: number, nextPeeked: boolean) => {
    const stored: ContributionFabStoredPosition = {
      x,
      y,
      width: boundsRef.current.screenWidth,
      height: boundsRef.current.screenHeight,
      peeked: nextPeeked,
    };
    memoryPosition = stored;
    setPeeked(nextPeeked);
    void persistStorage
      .setItem(CONTRIBUTION_FAB_POSITION_KEY, JSON.stringify(stored))
      .catch(() => undefined);
  }, []);

  const firePress = useCallback(() => {
    onPressRef.current();
  }, []);

  useEffect(() => {
    reduceMotionSV.value = reduceMotion;
  }, [reduceMotion, reduceMotionSV]);

  useEffect(() => {
    hiddenSV.value = hidden;
  }, [hidden, hiddenSV]);

  useEffect(() => {
    readySV.value = ready;
  }, [ready, readySV]);

  useLayoutEffect(() => {
    minX.value = bounds.minX;
    maxX.value = bounds.maxX;
    minY.value = bounds.minY;
    maxY.value = bounds.maxY;
    peekMinX.value = bounds.peekMinX;
    peekMaxX.value = bounds.peekMaxX;
    screenWidth.value = bounds.screenWidth;
    const next = restoreContributionFabPosition(memoryPosition, bounds);
    applyPosition(next.x, next.y, next.peeked);
  }, [applyPosition, bounds, maxX, maxY, minX, minY, peekMaxX, peekMinX, screenWidth]);

  useEffect(() => {
    let cancelled = false;
    if (memoryPosition) {
      setReady(true);
      return;
    }

    persistStorage
      .getItem(CONTRIBUTION_FAB_POSITION_KEY)
      .then((raw) => {
        if (cancelled) return;
        const stored = parseContributionFabStoredPosition(raw);
        const next = stored
          ? restoreContributionFabPosition(stored, boundsRef.current)
          : defaultContributionFabPosition(boundsRef.current);
        if (stored) memoryPosition = stored;
        applyPosition(next.x, next.y, next.peeked);
        setReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        const next = defaultContributionFabPosition(boundsRef.current);
        applyPosition(next.x, next.y, next.peeked);
        setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [applyPosition]);

  const pan = Gesture.Pan()
    .minDistance(8)
    .hitSlop(peeked ? 28 : 16)
    .enabled(!hidden && ready)
    .onBegin(() => {
      cancelAnimation(translateX);
      cancelAnimation(translateY);
      startX.value = translateX.value;
      startY.value = translateY.value;
      startedPeekedSV.value = peekedSV.value;
      startSideSV.value = translateX.value + CONTRIBUTION_FAB_SIZE / 2 < screenWidth.value / 2 ? 0 : 1;
    })
    .onStart(() => {
      dragging.value = true;
      if (!reduceMotionSV.value) {
        scale.value = withTiming(1.08, { duration: Motion.duration.micro });
      }
      runOnJS(haptics.selection)();
    })
    .onUpdate((event) => {
      const lockSide = startedPeekedSV.value ? (startSideSV.value === 0 ? 'left' : 'right') : undefined;
      const next = clampContributionFabDragPosition(
        startX.value + event.translationX,
        startY.value + event.translationY,
        {
          minX: minX.value,
          maxX: maxX.value,
          minY: minY.value,
          maxY: maxY.value,
          peekMinX: peekMinX.value,
          peekMaxX: peekMaxX.value,
          screenWidth: screenWidth.value,
          screenHeight: 0,
        },
        lockSide,
      );
      translateX.value = next.x;
      translateY.value = next.y;
    })
    .onEnd((event) => {
      const lockSide = startedPeekedSV.value ? (startSideSV.value === 0 ? 'left' : 'right') : undefined;
      const next = resolveContributionFabRelease(
        translateX.value,
        translateY.value,
        {
          minX: minX.value,
          maxX: maxX.value,
          minY: minY.value,
          maxY: maxY.value,
          peekMinX: peekMinX.value,
          peekMaxX: peekMaxX.value,
          screenWidth: screenWidth.value,
          screenHeight: 0,
        },
        event.velocityX,
        lockSide,
      );
      peekedSV.value = next.peeked ? 1 : 0;
      if (reduceMotionSV.value) {
        translateX.value = next.x;
        translateY.value = next.y;
      } else {
        translateX.value = withSpring(next.x, {
          damping: Motion.spring.inertial.damping,
          stiffness: Motion.spring.inertial.stiffness,
          mass: Motion.spring.inertial.mass,
          overshootClamping: true,
          velocity: contributionFabInertiaVelocity(event.velocityX),
        });
        translateY.value = withSpring(next.y, {
          damping: Motion.spring.inertial.damping,
          stiffness: Motion.spring.inertial.stiffness,
          mass: Motion.spring.inertial.mass,
          overshootClamping: true,
          velocity: contributionFabInertiaVelocity(event.velocityY),
        });
      }
      runOnJS(persistPosition)(next.x, next.y, next.peeked);
    })
    .onFinalize(() => {
      if (!dragging.value) return;
      dragging.value = false;
      scale.value = reduceMotionSV.value ? 1 : withSpring(1, Motion.spring.soft);
    });

  const tap = Gesture.Tap()
    .enabled(!hidden && ready)
    .hitSlop(peeked ? 28 : 16)
    .onBegin(() => {
      if (!reduceMotionSV.value) {
        scale.value = withTiming(Motion.transform.pressScale, { duration: Motion.duration.micro });
      }
    })
    .onFinalize(() => {
      // The tap also finalizes when the pan wins the gesture.
      if (!dragging.value) scale.value = reduceMotionSV.value ? 1 : withSpring(1, Motion.spring.snappy);
    })
    .onEnd(() => {
      if (peekedSV.value) {
        const side = translateX.value + CONTRIBUTION_FAB_SIZE / 2 < screenWidth.value / 2 ? 'left' : 'right';
        const snapX = side === 'left' ? minX.value : maxX.value;
        const snapY = translateY.value;
        peekedSV.value = 0;
        if (reduceMotionSV.value) {
          translateX.value = snapX;
          scale.value = 1;
        } else {
          translateX.value = withSpring(snapX, Motion.spring.snappy);
          scale.value = withSpring(1, Motion.spring.soft);
        }
        runOnJS(persistPosition)(snapX, snapY, false);
        runOnJS(haptics.selection)();
        return;
      }
      runOnJS(firePress)();
    });

  const composed = Gesture.Exclusive(pan, tap);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: hiddenSV.value || !readySV.value ? 0 : 1,
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  // Only the artwork moves vertically. Keep the gesture bounds and edge snap stable.
  const faceStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.min(3, (1 - scale.value) * 50) }],
  }));

  return (
    <GestureDetector gesture={composed}>
      <Animated.View
        collapsable={false}
        pointerEvents={hidden || !ready ? 'none' : 'auto'}
        accessible={!hidden && ready}
        accessibilityRole="button"
        accessibilityLabel={peeked ? 'Bouton plus rangé' : accessibilityLabel}
        accessibilityHint={
          peeked
            ? 'Touchez pour afficher le bouton, ou faites glisser pour le déplacer.'
            : 'Touchez pour ouvrir. Poussez complètement contre un bord pour le ranger.'
        }
        style={[styles.fab, { backgroundColor: color }, animatedStyle]}
      >
        <View pointerEvents="none" style={styles.base} />
        <Animated.View pointerEvents="none" style={[styles.face, faceStyle]}>
          <Svg width="100%" height="100%" viewBox="0 0 56 56" style={StyleSheet.absoluteFill} accessible={false}>
            <Defs>
              <LinearGradient id="fabLight" x1="35%" y1="0%" x2="65%" y2="100%">
                <Stop offset="0%" stopColor={colors.brand.page} stopOpacity={0.48} />
                <Stop offset="46%" stopColor={colors.brand.page} stopOpacity={0} />
                <Stop offset="56%" stopColor={colors.brand.ink} stopOpacity={0} />
                <Stop offset="100%" stopColor={colors.brand.ink} stopOpacity={0.19} />
              </LinearGradient>
            </Defs>
            <Circle cx={28} cy={28} r={28} fill={colors.brand.page} />
            <Circle cx={28} cy={28} r={26} fill={color} />
            <Circle cx={28} cy={28} r={26} fill="url(#fabLight)" />
            <Path d="M 9 15 A 23 23 0 0 1 36 6.5" stroke={colors.brand.page} strokeOpacity={0.65}
              strokeWidth={1.6} strokeLinecap="round" fill="none" />
          </Svg>
          <BrandIcon name="plus" size={34} color={colors.brand.onAccent} fillColor={colors.brand.page} />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: CONTRIBUTION_FAB_SIZE,
    height: CONTRIBUTION_FAB_SIZE,
    borderRadius: CONTRIBUTION_FAB_SIZE / 2,
    shadowColor: colors.brand.ink,
    shadowOpacity: 0.36,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 8,
    elevation: 12,
  },
  base: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: CONTRIBUTION_FAB_SIZE / 2,
    backgroundColor: colors.brand.ink,
    opacity: 0.45,
  },
  face: {
    ...StyleSheet.absoluteFillObject,
    top: -4,
    bottom: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
