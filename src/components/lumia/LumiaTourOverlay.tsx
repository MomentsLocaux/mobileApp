import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  useWindowDimensions,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, Mask, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackIcon, CloseIcon } from '@/components/ui/ActionIcons';
import { Button } from '@/components/ui/Button';
import {
  tourPanelBounds,
  lumiaTourAndroidScrimInsets,
  type LumiaTourStep,
  type LumiaTourTargetRect,
} from '@/constants/lumiaTour';
import { LUMIA_NAME, LUMIA_TOUR_LOCAL } from '@/constants/lumia';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { borderRadius, colors, spacing, typography } from '@/constants/theme';
import { useLumiaTourStore } from '@/store/lumiaTourStore';
import { haptics } from '@/utils/haptics';

const SCRIM = 'rgba(26, 51, 41, 0.72)';
const AVATAR_SIZE = 48;

type Props = {
  visible: boolean;
  steps: LumiaTourStep[];
  /** Height of the bottom tab bar. Android keeps it outside the scrim. */
  tabBarHeight: number;
  onDismiss: (reason: 'done' | 'skipped') => void;
  onStepChange?: (step: LumiaTourStep) => void;
};

const HEADER_BAND_FALLBACK = 176;

function AndroidTourScrim({ top, bottom }: { top: number; bottom: number }) {
  return (
    <>
      <View pointerEvents="auto" style={[StyleSheet.absoluteFill, styles.scrimFull, { top, bottom }]} />
      {top > 0 ? <View pointerEvents="auto" style={[styles.touchShield, { top: 0, height: top }]} /> : null}
      {bottom > 0 ? (
        <View pointerEvents="auto" style={[styles.touchShield, { bottom: 0, height: bottom }]} />
      ) : null}
    </>
  );
}

function SpotlightScrim({ hole }: { hole: LumiaTourTargetRect | null }) {
  const { width: W, height: H } = useWindowDimensions();

  if (!hole || hole.width <= 0 || hole.height <= 0) {
    return <View style={[StyleSheet.absoluteFill, styles.scrimFull]} pointerEvents="auto" />;
  }

  const radius = hole.radius ?? Math.min(hole.width, hole.height) / 2;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="auto">
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Defs>
          <Mask id="lumiaTourHole" x="0" y="0" width={W} height={H}>
            <Rect x="0" y="0" width={W} height={H} fill="#ffffff" />
            <Rect
              x={hole.x}
              y={hole.y}
              width={hole.width}
              height={hole.height}
              rx={radius}
              ry={radius}
              fill="#000000"
            />
          </Mask>
        </Defs>
        <Rect x="0" y="0" width={W} height={H} fill={SCRIM} mask="url(#lumiaTourHole)" />
      </Svg>
    </View>
  );
}

export function LumiaTourOverlay({ visible, steps, tabBarHeight, onDismiss, onStepChange }: Props) {
  const insets = useSafeAreaInsets();
  const targets = useLumiaTourStore((s) => s.targets);
  const headerBandHeight = useLumiaTourStore((s) => s.headerBandHeight);
  const setActiveTargetId = useLumiaTourStore((s) => s.setActiveTargetId);
  const [index, setIndex] = useState(0);
  const reduceMotion = useReduceMotion(true);
  const step = steps[index];
  const isLast = index >= steps.length - 1;
  const { height, width } = useWindowDimensions();

  useEffect(() => {
    if (!visible || !step) setIndex(0);
  }, [visible, step]);

  useEffect(() => {
    if (!visible || !step) return;
    onStepChange?.(step);
    setActiveTargetId(step.target ?? null);
    return () => setActiveTargetId(null);
  }, [visible, step, onStepChange, setActiveTargetId, width, height]);

  if (!visible || !step) return null;
  const target = step.target ? targets[step.target] : undefined;
  const content = step.target === 'widgets' || step.target === 'searchViews';
  const band = lumiaTourAndroidScrimInsets(step.target, {
    tabBarHeight,
    headerClearance: insets.top + (headerBandHeight || HEADER_BAND_FALLBACK),
  });
  const bounds = tourPanelBounds(height, insets.top, insets.bottom, target);

  const compact = height - bounds.top - bounds.bottom < 360;

  const skip = () => {
    haptics.light();
    onDismiss('skipped');
  };
  const goNext = () => {
    haptics.selection();
    if (isLast) onDismiss('done');
    else setIndex((prev) => Math.min(prev + 1, steps.length - 1));
  };

  return (
    <Modal
      visible
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={skip}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={styles.root} accessibilityViewIsModal onAccessibilityEscape={skip}>
        {Platform.OS === 'android' && !content ? (
          <AndroidTourScrim top={band.top} bottom={band.bottom} />
        ) : (
          <SpotlightScrim hole={target ?? null} />
        )}
        <View
          style={[
            styles.bubbleWrap,
            bounds,
            {
              left: insets.left + spacing.md,
              right: insets.right + spacing.md,
            },
          ]}
          pointerEvents="box-none"
        >
          <View style={[styles.bubble, compact && styles.compactBubble]}>
            <ScrollView
              key={step.id}
              style={styles.scroll}
              contentContainerStyle={styles.message}
              showsVerticalScrollIndicator
            >
              <View style={styles.bubbleHeader}>
                <Image
                  source={LUMIA_TOUR_LOCAL}
                  style={[styles.avatar, compact && styles.compactAvatar]}
                  accessible={false}
                />
                <Text style={styles.name}>{LUMIA_NAME}</Text>
                <Text style={styles.progress} accessibilityLabel={`Étape ${index + 1} sur ${steps.length}`}>
                  {index + 1} / {steps.length}
                </Text>
                {compact && !isLast && (
                  <Pressable
                    onPress={skip}
                    accessibilityRole="button"
                    accessibilityLabel="Passer le tour Lumia"
                    style={styles.close}
                  >
                    <CloseIcon size={20} color={colors.brand.ink} />
                  </Pressable>
                )}
              </View>
              <View
                accessibilityLiveRegion="polite"
                accessible
                accessibilityLabel={step.title + '. ' + step.body}
              >
                <Text style={[styles.title, compact && typography.h5]} accessibilityRole="header">
                  {step.title}
                </Text>
                <Text style={[styles.body, compact && typography.bodySmall]}>{step.body}</Text>
              </View>
            </ScrollView>
            <View style={styles.actions}>
              {index > 0 && (
                <Pressable
                  onPress={() => setIndex((prev) => Math.max(0, prev - 1))}
                  accessibilityRole="button"
                  accessibilityLabel="Étape précédente"
                  style={styles.previous}
                >
                  <BackIcon size={22} color={colors.brand.ink} />
                </Pressable>
              )}
              <View style={styles.next}>
                <Button title={isLast ? 'Terminer' : 'Suivant'} onPress={goNext} fullWidth size="md" />
              </View>
            </View>
            {!compact && !isLast && (
              <Pressable
                onPress={skip}
                accessibilityRole="button"
                accessibilityLabel="Passer le tour Lumia"
                style={styles.skipWrap}
              >
                <Text style={styles.skip}>Passer le tour</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrimFull: {
    backgroundColor: SCRIM,
  },
  touchShield: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: 'transparent',
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    backgroundColor: colors.brand.surfaceMuted,
  },
  bubbleWrap: { position: 'absolute', justifyContent: 'center', alignItems: 'center' },
  bubble: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '100%',
    flexShrink: 1,
    backgroundColor: colors.brand.page,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    borderWidth: 1.5,
    borderColor: colors.brand.secondary,
  },
  compactBubble: { padding: 12, gap: spacing.xs },
  compactAvatar: { width: 36, height: 36 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  message: { gap: spacing.sm, paddingBottom: spacing.sm },
  bubbleHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { ...typography.h6, color: colors.brand.ink, flex: 1 },
  progress: { ...typography.caption, color: colors.brand.textSecondary },
  title: { ...typography.h4, color: colors.brand.ink, marginBottom: spacing.xs },
  body: { ...typography.body, color: colors.brand.forest },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  previous: {
    width: 48,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: colors.brand.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  next: { flex: 1 },
  skipWrap: { alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  skip: { ...typography.bodySmall, color: colors.brand.forest, textDecorationLine: 'underline' },
});
