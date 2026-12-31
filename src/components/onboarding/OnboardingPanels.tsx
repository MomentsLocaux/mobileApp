import React from 'react';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, type LucideIcon } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, typography } from '@/constants/theme';
import { haptics } from '@/utils/haptics';

type ChoiceProps = {
  icon: LucideIcon;
  title: string;
  detail: string;
  selected: boolean;
  onSelect: () => void;
};

export function OnboardingChoice({ icon: Icon, title, detail, selected, onSelect }: ChoiceProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={title + '. ' + detail}
      onPress={() => { haptics.selection(); onSelect(); }}
      style={({ pressed }) => [styles.card, selected && styles.selected, pressed && styles.pressed]}
    >
      <View style={styles.row}>
        <View style={[styles.icon, selected && styles.activeIcon]}>
          <Icon size={20} color={colors.brand.ink} />
        </View>
        <Text style={styles.title}>{title}</Text>
        <View style={[styles.radio, selected && styles.checked]}>
          {selected && <Check size={15} strokeWidth={3} color={colors.brand.page} />}
        </View>
      </View>
      <Text style={styles.detail}>{detail}</Text>
    </Pressable>
  );
}

export function OnboardingPreview({ title, detail, children }: React.PropsWithChildren<{ title: string; detail: string }>) {
  return (
    <LinearGradient colors={[colors.brand.ink, '#215643']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.preview}>
      <View pointerEvents="none" style={styles.orbit} />
      <View pointerEvents="none" style={[styles.orbit, styles.inner]} />
      {children}
      <View style={styles.copy}>
        <Text style={styles.previewTitle} numberOfLines={2}>{title}</Text>
        <Text style={styles.previewDetail}>{detail}</Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, borderColor: colors.brand.line, borderRadius: 22, padding: 16, gap: 10, backgroundColor: colors.brand.surface },
  selected: { backgroundColor: colors.brand.surfaceMuted, borderColor: colors.brand.secondary },
  pressed: { opacity: 0.8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 38, height: 38, backgroundColor: colors.brand.surfaceMuted, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },
  activeIcon: { backgroundColor: colors.primary[100] },
  title: { ...typography.bodyBold, flex: 1, color: colors.brand.ink },
  detail: { ...typography.bodySmall, color: colors.brand.textSecondary },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.primary[300], alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: colors.brand.ink, borderColor: colors.brand.ink },
  preview: { overflow: 'hidden', borderRadius: 24, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  orbit: { position: 'absolute', width: 206, height: 206, borderRadius: 103, top: -113, right: -66, borderColor: '#B9EB761C', borderWidth: 1 },
  inner: { top: -135, right: -48 },
  copy: { flex: 1, gap: 4 },
  previewTitle: { ...typography.h5, color: colors.brand.page },
  previewDetail: { ...typography.bodySmall, color: colors.primary[100] },
});

export function OnboardingProgress({ current, total }: { current: number; total: number }) {
  const ratio = useSharedValue(current / total);
  React.useEffect(() => {
    ratio.value = withTiming(current / total, { duration: 300, reduceMotion: ReduceMotion.System });
  }, [current, ratio, total]);
  const fill = useAnimatedStyle(() => ({ width: `${ratio.value * 100}%` as const }));
  return (
    <View style={track.rail} accessible accessibilityRole="progressbar"
      accessibilityLabel="Progression du profil" accessibilityValue={{ min: 0, max: total, now: current }}>
      <Animated.View style={[track.fill, fill]}>
        <View style={track.dot} />
      </Animated.View>
    </View>
  );
}

const track = StyleSheet.create({
  rail: { width: '23%', height: 6, backgroundColor: colors.primary[100], borderRadius: 3 },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.brand.secondary, justifyContent: 'center' },
  dot: { position: 'absolute', right: -3, width: 12, height: 12, borderRadius: 6, backgroundColor: colors.brand.secondary,
    shadowColor: colors.brand.secondary, shadowOpacity: 0.6, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
});
