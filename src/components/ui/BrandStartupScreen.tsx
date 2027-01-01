import React, { useEffect } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  cancelAnimation, Easing, interpolateColor, runOnJS, useAnimatedProps, useAnimatedStyle,
  useReducedMotion, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { BRAND_MARK_ARROW, BRAND_MARK_BASE, BRAND_MARK_ROUTE } from '@/constants/brand-mark';
import { colors, typography } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/useReduceMotion';

const Stroke = Animated.createAnimatedComponent(Path);
const [left, right] = BRAND_MARK_BASE.split(/(?=M)/);
const strokes = [
  { path: left, length: 28, start: 365, end: 1020 },
  { path: right, length: 7, start: 690, end: 995 },
  { path: BRAND_MARK_ROUTE, length: 35.51, start: 775, end: 1430 },
  { path: BRAND_MARK_ARROW, length: 14, start: 1350, end: 1630 },
];
// The last sparks disappear 65 ms after reaching the final stroke.
const flightMs = strokes[strokes.length - 1].end + 65;
const night = '#0B3028';
const { page, text, secondary } = colors.brand;
const size = 160;

function progress(time: number, start: number, end: number) {
  'worklet';
  const p = Math.min(1, Math.max(0, (time - start) / (end - start)));
  return p * p * (3 - 2 * p);
}

type ElementProps = { index: number; clock: SharedValue<number> };

function LogoStroke({ index, clock }: ElementProps) {
  const { path, length, start, end } = strokes[index];
  const props = useAnimatedProps(() => {
    const fraction = progress(clock.value, start, end);
    return {
      opacity: fraction > 0 ? 1 : 0,
      strokeDashoffset: length * (1 - fraction),
    };
  });
  return <Stroke d={path} stroke={index < 2 ? page : secondary} animatedProps={props} fill="none" strokeWidth={3.2}
    strokeDasharray={[length, length + 1]} strokeLinecap="round" strokeLinejoin="round" />;
}

function Firefly({ index, clock }: ElementProps) {
  const angle = index * 2.4;
  const bend = Math.sin(index) * 1.7;
  const radius = 105 + (index * 47) % 147;
  const { start, end } = strokes[index % strokes.length];
  const u = ((index * 17) % 31) / 31;
  const arrival = start + (end - start) * u;
  const x = [25 + 35 * u, 130, 95 + 35 * u, 95 + 35 * Math.min(1, u * 2)][index % 4];
  const y = [130 - 90 * u, 95 + 35 * u, 105 - 70 * u, 35 + 35 * Math.max(0, u * 2 - 1)][index % 4];
  const animated = useAnimatedStyle(() => {
    const t = clock.value;
    if (t >= arrival + 65) return { opacity: 0 };
    const distance = 1 - progress(t, 100 + u * 110, arrival);
    const a = angle + distance * bend;
    return {
      opacity: progress(t, u * 175, u * 175 + 145) * (1 - progress(t, arrival - 35, arrival + 65)),
      transform: [
        { translateX: x + radius * distance * Math.cos(a) },
        { translateY: y + radius * distance * 1.68 * Math.sin(a) },
        { scale: .58 + u * .65 },
      ],
    };
  });
  return <Animated.View style={[styles.glow, animated]}><View style={styles.halo}><View style={styles.spark} /></View></Animated.View>;
}

const Fireflies = React.memo(function Fireflies({ onSettled }: { onSettled?: () => void }) {
  // Stop updating all particle transforms before the app mounts behind the wordmark.
  const flight = useSharedValue(0);
  useEffect(() => {
    flight.value = withTiming(flightMs, { duration: flightMs, easing: Easing.linear }, finished => {
      if (finished && onSettled) runOnJS(onSettled)();
    });
    return () => cancelAnimation(flight);
  }, [flight, onSettled]);
  return <>{Array.from({ length: 36 }, (_, index) => (
    <Firefly key={index} index={index} clock={flight} />
  ))}</>;
});

type Props = {
  onLayout?: ViewProps['onLayout'];
  onSettled?: () => void;
  fontsReady?: boolean;
  coldStart?: boolean;
};

export const BrandStartupScreen = React.memo(function BrandStartupScreen({
  onLayout, onSettled, fontsReady = true, coldStart = false,
}: Props) {
  const reduced = useReduceMotion(useReducedMotion());
  const animate = coldStart && !reduced;
  const clock = useSharedValue(animate ? 0 : 3000);
  useEffect(() => {
    clock.value = animate ? withTiming(3000, { duration: 3000, easing: Easing.linear }) : 3000;
    return () => cancelAnimation(clock);
  }, [animate, clock]);
  const background = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(clock.value, [2380, 2910], [night, page]),
  }));
  // Crossfade the finished M without updating SVG stroke colors during the home mount.
  const ink = useAnimatedStyle(() => ({ opacity: progress(clock.value, 2380, 2910) }));
  const name = useAnimatedStyle(() => ({
    color: interpolateColor(clock.value, [2380, 2910], [page, text]),
    opacity: progress(clock.value, 1780, 2200),
    transform: [{ translateY: 9 * (1 - progress(clock.value, 1780, 2200)) }],
  }));
  return (
    <Animated.View style={[styles.screen, background]} onLayout={onLayout} accessible
      accessibilityRole="progressbar" accessibilityLabel="Chargement de Moments Locaux">
      <View style={styles.mark}>
        {animate && <Fireflies onSettled={onSettled} />}
        <Svg width={size} height={size} viewBox="0 0 32 32">
          {strokes.map(({ path }, index) => <LogoStroke key={path} index={index} clock={clock} />)}
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, ink]}>
          <Svg width={size} height={size} viewBox="0 0 32 32">
            <Path d={BRAND_MARK_BASE} stroke={text} fill="none" strokeWidth={3.2}
              strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </Animated.View>
      </View>
      <Animated.Text style={[styles.name, fontsReady && typography.h2, name]}>Moments Locaux</Animated.Text>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.brand.page, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  name: { fontSize: 28, fontWeight: '700', textAlign: 'center', marginTop: 16 },
  mark: { width: size, height: size },
  glow: { position: 'absolute', top: -13, left: -13, width: 26, height: 26, borderRadius: 13,
    backgroundColor: 'rgba(190,255,90,0.07)', alignItems: 'center', justifyContent: 'center' },
  halo: { padding: 4, backgroundColor: 'rgba(195,255,97,0.25)', borderRadius: 8 },
  spark: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#FCFFCF' },
});
