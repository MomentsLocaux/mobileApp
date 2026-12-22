import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { BlurView } from 'expo-blur';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Briefcase, Sparkles, Camera, Pencil, ChevronRight, Bug } from 'lucide-react-native';
import { CloseIcon } from '@/components/ui/ActionIcons';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';
import { Motion } from '@/constants/motion';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { FloatingPressable } from '@/components/ui/FloatingPressable';
import { haptics } from '@/utils/haptics';
import { useCreateEventStore } from '@/hooks/useCreateEventStore';
import { useEventPublishSurfaces } from '@/hooks/useEventPublishSurfaces';
import type { EventSubmissionSource } from '@/types/event-submission';

type Step = 'intent' | 'method';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Called when guest taps contribute — parent opens GuestGateModal. */
  onRequireAuth?: (title: string) => void;
  isGuest?: boolean;
  /** Authenticated users can open the existing bug reporter from this sheet. */
  showBugReport?: boolean;
};

/**
 * Unified contribute sheet behind the contribution FAB.
 * Intent (orga vs suggest) when both available, then method (affiche IA vs manuel),
 * plus bug / improvement reporting.
 */
export function EventContributeSheet({
  visible,
  onClose,
  onRequireAuth,
  isGuest,
  showBugReport = false,
}: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const reduceMotion = useReduceMotion();
  const progress = useSharedValue(0);
  const dragY = useSharedValue(0);
  const { canOrganize, eventSuggest, needsIntentChooser, routes } = useEventPublishSurfaces();
  const canContribute = canOrganize || eventSuggest;
  const resetStore = useCreateEventStore((s) => s.reset);
  const setSubmissionSource = useCreateEventStore((s) => s.setSubmissionSource);

  const [step, setStep] = useState<Step>('intent');
  const [intent, setIntent] = useState<EventSubmissionSource>('community_suggest');

  useEffect(() => {
    if (!visible) {
      progress.value = 0;
      return;
    }
    const initialIntent: EventSubmissionSource = canOrganize
      ? needsIntentChooser
        ? 'organizer_create'
        : 'organizer_create'
      : 'community_suggest';
    setIntent(initialIntent);
    setStep(needsIntentChooser ? 'intent' : 'method');
    progress.value = reduceMotion ? 1 : withSpring(1, Motion.spring.sheet);
    dragY.value = 0;
  }, [visible, canOrganize, needsIntentChooser, progress, dragY, reduceMotion]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * 40 + dragY.value }],
    opacity: 0.94 + progress.value * 0.06,
  }));

  const closeAnimated = () => {
    if (reduceMotion) {
      onClose();
      return;
    }
    progress.value = withTiming(0, {
      duration: Motion.duration.fast,
      easing: Motion.easing.exit,
    });
    setTimeout(onClose, Motion.duration.fast);
  };

  const closeRef = useRef(closeAnimated);
  closeRef.current = closeAnimated;
  const requestClose = useCallback(() => {
    closeRef.current();
  }, []);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY(12)
        .failOffsetX([-24, 24])
        .onUpdate((event) => {
          dragY.value = Math.max(0, event.translationY);
        })
        .onEnd((event) => {
          if (event.translationY > 72 || event.velocityY > 900) {
            dragY.value = 0;
            runOnJS(requestClose)();
            return;
          }
          dragY.value = withSpring(0, Motion.spring.sheet);
        }),
    [dragY, requestClose],
  );

  const ensureAuth = (gateTitle: string) => {
    if (isGuest) {
      // Close this sheet in the same turn. A second modal on top of a closing one
      // leaves an invisible touch layer and freezes the app.
      onClose();
      onRequireAuth?.(gateTitle);
      return false;
    }
    return true;
  };

  const goPoster = (source: EventSubmissionSource) => {
    if (!ensureAuth(source === 'community_suggest' ? 'Suggérer un événement' : 'Créer un événement')) {
      return;
    }
    if (!eventSuggest) {
      goManual(source);
      return;
    }
    haptics.selection();
    resetStore();
    setSubmissionSource(source);
    closeAnimated();
    router.push(`${routes.posterSuggest}?source=${source}` as any);
  };

  const goBugReport = () => {
    if (!ensureAuth('Reporter un bug')) {
      return;
    }
    haptics.selection();
    closeAnimated();
    router.push('/bug-report' as any);
  };

  const goManual = (source: EventSubmissionSource) => {
    if (!ensureAuth(source === 'community_suggest' ? 'Suggérer un événement' : 'Créer un événement')) {
      return;
    }
    haptics.selection();
    resetStore();
    setSubmissionSource(source);
    closeAnimated();
    router.push(routes.eventFormStepper as any);
  };

  const chooseIntent = (source: EventSubmissionSource) => {
    haptics.selection();
    setIntent(source);
    // Organizer-only without suggest flag: skip method, go straight to form.
    if (source === 'organizer_create' && !eventSuggest) {
      goManual(source);
      return;
    }
    setStep('method');
  };

  // Direct open path when only organizer create (no suggest): skip sheet UI for method if needed.
  // Parent may still open sheet; we render method for suggest or both.

  const assistanceOnly = !canContribute && showBugReport;

  const title = assistanceOnly
    ? 'Reporter un bug / Suggérer une amélioration'
    : step === 'intent'
      ? 'Que souhaitez-vous faire ?'
      : intent === 'community_suggest'
        ? 'Suggérer un événement'
        : 'Créer un événement';

  const subtitle = assistanceOnly
    ? 'Décrivez le problème ou l’idée. Le formulaire de signalement s’ouvre ensuite.'
    : step === 'intent'
      ? 'Choisissez votre rôle pour cet événement.'
      : 'Préremplir avec une affiche, ou saisir vous-même.';

  const bugOption = showBugReport ? (
    <OptionRow
      icon={Bug}
      title="Reporter un bug / Suggérer une amélioration"
      subtitle="Ouvre le formulaire de signalement"
      onPress={goBugReport}
    />
  ) : null;

  return (
    <Modal visible={visible} animationType="none" transparent onRequestClose={closeAnimated}>
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[styles.backdropWrap, backdropStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeAnimated} accessibilityLabel="Fermer">
            {Platform.OS === 'ios' ? (
              <BlurView intensity={28} tint="dark" style={StyleSheet.absoluteFill} />
            ) : (
              <View style={[StyleSheet.absoluteFill, styles.androidDim]} />
            )}
            <View style={styles.backdropTint} />
          </Pressable>
        </Animated.View>

        <GestureDetector gesture={pan}>
          <Animated.View
            style={[
              styles.sheet,
              sheetStyle,
              { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.sm, zIndex: 2 },
            ]}
          >
          <View style={styles.handleRow}>
            <View style={styles.handle} />
            <FloatingPressable
              onPress={closeAnimated}
              accessibilityLabel="Fermer"
              style={styles.closeBtn}
            >
              <CloseIcon size={18} color={colors.brand.textSecondary} />
            </FloatingPressable>
          </View>

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>

          {assistanceOnly ? (
            <View style={styles.options}>{bugOption}</View>
          ) : step === 'intent' ? (
            <View style={styles.options}>
              <OptionRow
                icon={Briefcase}
                title="Je suis l’organisateur"
                subtitle="Créer et publier mon événement"
                onPress={() => chooseIntent('organizer_create')}
              />
              <OptionRow
                icon={Sparkles}
                title="Je suggère un événement"
                subtitle="Événement repéré (affiche, flyer…)"
                onPress={() => chooseIntent('community_suggest')}
              />
              {bugOption ? (
                <>
                  <View style={styles.assistDivider} />
                  <Text style={styles.assistLabel}>ASSISTANCE</Text>
                  {bugOption}
                </>
              ) : null}
            </View>
          ) : (
            <View style={styles.options}>
              {eventSuggest ? (
                <OptionRow
                  icon={Camera}
                  title="Scanner une affiche"
                  subtitle="L’IA préremplit le formulaire"
                  onPress={() => goPoster(intent)}
                />
              ) : null}
              <OptionRow
                icon={Pencil}
                title="Saisie manuelle"
                subtitle="Remplir le formulaire soi-même"
                onPress={() => goManual(intent)}
              />
              {needsIntentChooser ? (
                <TouchableOpacity
                  onPress={() => setStep('intent')}
                  style={styles.backLink}
                  accessibilityRole="button"
                >
                  <Text style={styles.backLinkText}>← Changer d’intention</Text>
                </TouchableOpacity>
              ) : null}
              {bugOption ? (
                <>
                  <View style={styles.assistDivider} />
                  <Text style={styles.assistLabel}>ASSISTANCE</Text>
                  {bugOption}
                </>
              ) : null}
            </View>
          )}
        </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

function OptionRow({
  icon: Icon,
  title,
  subtitle,
  onPress,
}: {
  icon: typeof Briefcase;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={styles.option}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <View style={styles.optionIcon}>
        <Icon size={20} color={colors.brand.secondary} />
      </View>
      <View style={styles.optionText}>
        <Text style={styles.optionTitle}>{title}</Text>
        <Text style={styles.optionSubtitle}>{subtitle}</Text>
      </View>
      <ChevronRight size={18} color={colors.brand.textSecondary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdropWrap: {
    ...StyleSheet.absoluteFillObject,
  },
  androidDim: {
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  backdropTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 25, 0.35)',
  },
  sheet: {
    backgroundColor: colors.brand.page,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderColor: 'rgba(26, 51, 41, 0.08)',
  },
  handleRow: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(26, 51, 41, 0.2)',
  },
  closeBtn: {
    position: 'absolute',
    right: 0,
    top: -4,
    padding: spacing.sm,
  },
  title: {
    ...typography.h4,
    color: colors.brand.text,
  },
  subtitle: {
    ...typography.bodySmall,
    color: colors.brand.textSecondary,
    marginBottom: spacing.sm,
  },
  options: {
    gap: spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: 'rgba(26, 51, 41, 0.12)',
    backgroundColor: colors.brand.surface,
  },
  optionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(124, 181, 24, 0.12)',
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
  optionTitle: {
    ...typography.body,
    fontWeight: '700',
    color: colors.brand.text,
  },
  optionSubtitle: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  backLink: {
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  backLinkText: {
    ...typography.bodySmall,
    color: colors.brand.textSecondary,
    fontWeight: '600',
  },
  assistDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(26, 51, 41, 0.12)',
    marginTop: spacing.xs,
  },
  assistLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.brand.textSecondary,
    letterSpacing: 1.2,
    marginTop: spacing.xs,
  },
});
