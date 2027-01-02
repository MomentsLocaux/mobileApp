import React, { useEffect, useState } from 'react';
import {
  Animated,
  ScrollView,
  useWindowDimensions,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackIcon } from '@/components/ui/ActionIcons';
import { Button } from '@/components/ui/Button';
import { expressTour, type LumiaTourStep } from '@/constants/lumiaTour';
import { LUMIA_NAME, LUMIA_TOUR_LOCAL } from '@/constants/lumia';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { colors, typography } from '@/constants/theme';
import { haptics } from '@/utils/haptics';
import { TourDemo } from './TourDemo';
import { TourOrbit, TourWelcome, WELCOME_MS } from './TourWelcome';

type Props = {
  visible: boolean;
  city?: string;
  name?: string;
  steps: LumiaTourStep[];
  avatarUrl?: string | null;
  onDismiss: (reason: 'done' | 'skipped') => void;
  onStepChange?: (step: LumiaTourStep) => void;
};

export function LumiaTourOverlay(props: Props) {
  // A replay starts at the introduction even if the previous visit was skipped.
  return props.visible && props.steps.length ? <Visit {...props} /> : null;
}

function Visit({ steps: full, avatarUrl, city, name, onDismiss, onStepChange }: Props) {
  const insets = useSafeAreaInsets();
  const [express, setExpress] = useState(false);
  const steps = React.useMemo(() => express ? expressTour(full) : full, [express, full]);
  const [index, setIndex] = useState(0);
  const [replay, setReplay] = useState(0);
  const [exit, setExit] = useState<'done' | 'skipped' | null>(null);
  const still = useReduceMotion(true);
  const { height, width, fontScale } = useWindowDimensions();
  const step = steps[Math.min(index, steps.length - 1)];
  const last = step.id === 'closing' || (express && index === steps.length - 1);
  const [enter] = useState(() => new Animated.Value(1));

  const current = exit ? full[full.length - 1] : step;
  useEffect(() => {
    onStepChange?.(current);
  }, [current, onStepChange]);

  useEffect(() => {
    if (!exit) return;
    const timer = setTimeout(() => onDismiss(exit), still ? 0 : WELCOME_MS);
    return () => clearTimeout(timer);
  }, [exit, onDismiss, still]);

  useEffect(() => {
    enter.setValue(still ? 1 : 0);
    if (still) return;
    const animation = Animated.timing(enter, { toValue: 1, duration: 310, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [enter, step.id, still]);

  const available = height - insets.top - insets.bottom - 24;
  const dashboard = full.some(item => item.id === 'widgets');
  const chat = steps.some(item => item.id === 'headerChat');
  const portrait = step.id === 'welcome';
  const [expanding, setExpanding] = useState(false);
  const [zoom] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!expanding || exit) return;
    const animation = Animated.timing(zoom, { toValue: 1, duration: still ? 0 : 620, useNativeDriver: true });
    animation.start(({ finished }) => { if (finished) setExit('done'); });
    return () => animation.stop();
  }, [expanding, exit, still, zoom]);
  const compact = available < 550 || width < 360;
  const stage = Math.min(600, Math.max(175, available - (compact ? 284 : 312) * Math.max(1, fontScale)));
  const magnification = Math.max(height / stage, width * 2 / stage) * 1.33;
  const offset = height / 2 - (insets.top + 93 + stage / 2);
  const skip = () => {
    if (exit || expanding) return;
    haptics.light();
    setExit('skipped');
  };
  const next = () => {
    haptics.selection();
    if (!last) setIndex(index + 1);
    else if (still || express) setExit('done');
    else setExpanding(true);
  };

  if (exit && still) return null;

  return (
    <Modal visible presentationStyle="fullScreen" animationType={still ? 'none' : 'fade'} onRequestClose={skip}>
      <View style={styles.root} accessibilityViewIsModal onAccessibilityEscape={skip}>
        {exit ? <TourWelcome name={name} city={city} size={Math.min(width - 32, height * .48, 350)} /> : (
          <Animated.View pointerEvents={expanding ? 'none' : 'auto'} style={[styles.wrap, {
            transform: [
              { translateY: Animated.multiply(zoom, offset * magnification) },
              { scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1, magnification] }) },
            ],
            paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12,
            paddingLeft: insets.left, paddingRight: insets.right,
          }]}>
            <Lights still={still} />
            <View style={styles.panel}>
              <View style={[styles.row, { minHeight: 44 }]}>
                <Text style={styles.name}>Tour de {LUMIA_NAME}</Text>
                {!portrait && <Text style={styles.progress}>{express ? index : index + 1} / {steps.length - (express ? 1 : 0)}</Text>}
                {!last && !portrait && <Pressable onPress={skip} accessibilityRole="button"
                  accessibilityLabel="Passer le tour Lumia" style={styles.link}>
                  <Text style={styles.label}>Passer</Text>
                </Pressable>}
              </View>
              {!portrait && <View style={styles.track}>
                {steps.map((item, n) => express && !n ? null : <View key={item.id} style={[styles.segment, n <= index && styles.active]} />)}
              </View>}
              <ScrollView key={step.id} style={styles.scroll} contentContainerStyle={styles.message}>
                <Animated.View style={{ opacity: enter, transform: [{ translateY: enter.interpolate({
                  inputRange: [0, 1], outputRange: [14, 0],
                }) }] }}>
                  {portrait && <View style={styles.orbit}>
                    <TourOrbit portrait still={still} size={Math.min(stage - 40, width - 58, compact ? 145 : 262)} />
                  </View>}
                  {!portrait && (
                    <>
                      <TourDemo key={String(still) + replay} id={step.id} still={still}
                        height={stage} width={Math.min(width - insets.left - insets.right - 32, 390)}
                        personal={full.some(item => item.id === "proposals")} dashboard={dashboard} chat={chat} avatarUrl={avatarUrl} name={name} />
                      <View style={styles.row}>
                        <Image source={LUMIA_TOUR_LOCAL} style={styles.avatar} accessible={false} />
                        <Text style={styles.example}>Exemple</Text>
                        {!still && (!last || express) && <Pressable style={styles.link} accessibilityRole="button"
                          onPress={() => setReplay(n => n + 1)}>
                          <Text style={styles.label}>Revoir le geste</Text>
                        </Pressable>}
                      </View>
                    </>
                  )}
                  <View accessibilityLiveRegion="polite" accessible accessibilityLabel={step.title + '. ' + step.body}>
                    <Text style={[styles.title, compact && typography.h5]} accessibilityRole="header">{step.title}</Text>
                    <Text style={[styles.body, compact && typography.bodySmall]}>{step.body}</Text>
                  </View>
                </Animated.View>
              </ScrollView>
              {portrait ? <View style={{ gap: 6 }}>
                <Button title="Visite express" onPress={() => { setExpress(true); next(); }} fullWidth />
                <Button title="Tour complet" variant="outline" onPress={() => { setExpress(false); next(); }} fullWidth />
                <Button title="Explorer directement" variant="ghost" onPress={skip} fullWidth />
              </View> : <View style={styles.row}>
                {index > 0 && <Pressable onPress={() => setIndex(index - 1)} accessibilityRole="button"
                  accessibilityLabel="Étape précédente" style={styles.previous}>
                  <BackIcon size={22} color={colors.brand.ink} />
                </Pressable>}
                <View style={styles.next}>
                  <Button title={last ? 'Découvrir mon accueil' : 'Suivant'}
                    onPress={next} fullWidth size="md" />
                </View>
              </View>}
            </View>
          </Animated.View>
        )}
      </View>
    </Modal>
  );
}

function Lights({ still }: { still: boolean }) {
  const [phase] = useState(() => new Animated.Value(.5));
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(Animated.sequence([1, 0].map(toValue =>
      Animated.timing(phase, { toValue, duration: 2450, isInteraction: false, useNativeDriver: true }))),
      { resetBeforeIteration: false });
    loop.start();
    return () => loop.stop();
  }, [phase, still]);
  return <View style={StyleSheet.absoluteFill} pointerEvents="none">
    {Array.from({ length: 10 }, (_, i) => <Animated.View key={i} style={{
      position: 'absolute', top: (13 + (i * 17) % 46) + '%' as `${number}%`,
      left: (i % 2 ? 94 - i : 5 + i) + '%' as `${number}%`,
      width: 7, height: 7, borderRadius: 4, backgroundColor: colors.brand.secondary,
      opacity: phase.interpolate({ inputRange: [0, 1], outputRange: i % 3 ? [.12, .48] : [.5, .15] }),
      transform: [{ translateY: Animated.multiply(phase, i % 3 ? 17 : -19) }],
    }} />)}
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.brand.page },
  wrap: { flex: 1, alignItems: 'center' },
  panel: { flex: 1, width: '100%', maxWidth: 460, paddingHorizontal: 16, gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { ...typography.h6, color: colors.brand.ink, flex: 1 },
  progress: { ...typography.caption, color: colors.brand.textSecondary },
  track: { flexDirection: 'row', gap: 3 },
  segment: { flex: 1, height: 4, borderRadius: 3, backgroundColor: colors.brand.line },
  active: { backgroundColor: colors.brand.secondary },
  scroll: { flexGrow: 1, flexShrink: 1 },
  message: { flexGrow: 1, justifyContent: 'center', paddingVertical: 6 },
  orbit: { alignItems: 'center', marginBottom: 16 },
  title: { ...typography.h4, color: colors.brand.ink, marginBottom: 6 },
  body: { ...typography.body, color: colors.brand.forest },
  link: { minHeight: 44, justifyContent: 'center' },
  label: { ...typography.label, color: colors.brand.forest },
  example: { ...typography.caption, color: colors.brand.textSecondary, flex: 1 },
  previous: { width: 48, minHeight: 48, borderRadius: 24, backgroundColor: colors.brand.surfaceMuted,
    alignItems: 'center', justifyContent: 'center' },
  next: { flex: 1 },
});
