import React from 'react';
import { Animated, StyleSheet, View, type ViewStyle } from 'react-native';
import { Sparkle } from 'lucide-react-native';
import { colors } from '@/constants/theme';

const sparks = [
  [-37, -19, 21], [24, -31, 16], [36, 16, 23], [-20, 33, 17],
] as const;

// Reuse the scene's native clock so replay, swipes and long presses stay in sync.
export function TourTap({ clock, start = 430, duration = 880, style }: {
  clock: Animated.Value | Animated.AnimatedInterpolation<number | string>;
  start?: number;
  duration?: number;
  style?: ViewStyle;
}) {
  const phase = (times: number[], outputRange: number[]) => clock.interpolate({
    inputRange: times.map(t => start + duration * t), outputRange, extrapolate: 'clamp',
  });
  const opacity = phase([0, .16, .78, 1], [0, 1, 1, 0]);
  const wave = phase([0, .35, 1], [.38, .82, 1.4]);
  const press = phase([0, .23, .42, .62, 1], [.35, 1.12, .83, 1, .84]);
  return (
    <Animated.View pointerEvents="none" style={[styles.center, style, { opacity }]}>
      <Animated.View style={[styles.wave, {
        opacity: phase([0, .3, 1], [0, 1, 0]), transform: [{ scale: wave }],
      }]} />
      <Animated.View style={[styles.point, { transform: [{ scale: press }] }]}>
        <View style={styles.core} />
      </Animated.View>
      {sparks.map(([x, y, size], i) => {
        const delay = i * .06;
        const shine = phase([.08 + delay, .36 + delay, .66 + delay, 1], [0, 1.15, .55, 0]);
        return (
          <Animated.View key={i} style={{ position: 'absolute', left: x - size / 2, top: y - size / 2,
            transform: [{ scale: shine }] }}>
            <Sparkle size={size} color={colors.brand.forest} fill={colors.brand.surface} strokeWidth={1.6} />
          </Animated.View>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', top: '50%', left: '50%', width: 0, height: 0, zIndex: 5 },
  wave: { position: 'absolute', left: -39, top: -39, width: 78, height: 78, borderRadius: 39,
    borderWidth: 4, borderColor: colors.brand.secondary, backgroundColor: 'rgba(124,181,24,0.22)' },
  point: { position: 'absolute', left: -19, top: -19, width: 38, height: 38, borderRadius: 19,
    borderWidth: 3, borderColor: colors.brand.forest, backgroundColor: colors.brand.secondary,
    alignItems: 'center', justifyContent: 'center', shadowColor: colors.brand.secondary,
    shadowOpacity: .95, shadowRadius: 9, shadowOffset: { width: 0, height: 0 } },
  core: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.brand.surface },
});
