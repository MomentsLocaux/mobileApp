import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import { EyeOff } from 'lucide-react-native';
import { colors, typography, spacing } from '@/constants/theme';
import type { EventWithCreator } from '@/types/database';
import { changeHiddenEvents } from '@/store/hiddenEventsStore';
import { useAgendaSwipeActions, type OnAgendaSwipeStart } from '@/components/agenda/AgendaSwipeAction';

type HideActions = { confirm: (event: EventWithCreator) => void; onSwipeStart: OnAgendaSwipeStart };
const Context = createContext<HideActions | null>(null);
export const useHideMoment = () => useContext(Context);

export function HideMomentProvider({
  user,
  guest,
  onHidden,
  onSavingChange,
  children,
}: {
  user?: string;
  guest: () => void;
  onHidden?: () => void;
  onSavingChange?: (saving: boolean) => void;
  children: React.ReactNode;
}) {
  const { closeSwipe, handleSwipeStart } = useAgendaSwipeActions();
  const confirm = useCallback(
    (event: EventWithCreator) => {
      closeSwipe();
      if (!user) {
        guest();
        return;
      }
      Alert.alert(
        'Masquer ce moment ?',
        '« ' +
          event.title +
          ' » disparaîtra de tes recherches et de tes propositions. Tu pourras le réafficher dans Mon agenda → Masqués.',
        [
          { text: 'Annuler', style: 'cancel' },
          {
            text: 'Masquer',
            onPress: () => {
              onSavingChange?.(true);
              void changeHiddenEvents(user, [event.id], true)
                .then(onHidden, () => Alert.alert('Masquage impossible', 'Vérifie ta connexion et réessaie.'))
                .finally(() => onSavingChange?.(false));
            },
          },
        ],
      );
    },
    [user, guest, closeSwipe, onHidden, onSavingChange],
  );
  const actions = useMemo(() => ({ confirm, onSwipeStart: handleSwipeStart }), [confirm, handleSwipeStart]);
  return <Context.Provider value={actions}>{children}</Context.Provider>;
}

export function HideSwipe({
  event,
  children,
  enabled = true,
}: {
  event: EventWithCreator;
  children: React.ReactNode;
  enabled?: boolean;
}) {
  const actions = useHideMoment();
  const ref = useRef<Swipeable>(null);
  const [open, setOpen] = useState(false);
  const handle = useMemo(
    () => ({
      close: () => {
        ref.current?.close();
        setOpen(false);
      },
    }),
    [],
  );
  if (!actions || !enabled) return <>{children}</>;
  return (
    <Swipeable
      ref={ref}
      dragOffsetFromRightEdge={14}
      dragOffsetFromLeftEdge={14}
      friction={1.08}
      animationOptions={{ speed: 24, bounciness: 0, overshootClamping: true }}
      failOffsetY={[-12, 12]}
      rightThreshold={40}
      overshootLeft={false}
      overshootRight={false}
      onSwipeableOpenStartDrag={() => actions.onSwipeStart(handle)}
      onSwipeableWillOpen={() => {
        actions.onSwipeStart(handle);
        setOpen(true);
      }}
      onSwipeableWillClose={() => setOpen(false)}
      renderRightActions={(progress) => (
        <Animated.View
          pointerEvents={open ? 'auto' : 'none'}
          style={[
            styles.action,
            {
              opacity: progress.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0.85, 1] }),
              transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [ACTION_WIDTH, 0] }) }],
            },
          ]}
        >
          <Pressable
            disabled={!open}
            accessibilityRole="button"
            accessibilityLabel={'Masquer ' + event.title}
            importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
            accessibilityElementsHidden={!open}
            style={({ pressed }) => [styles.hide, pressed && styles.pressed]}
            onPress={() => actions.confirm(event)}
          >
            <HideActionLabel />
          </Pressable>
        </Animated.View>
      )}
    >
      {children}
    </Swipeable>
  );
}
const ACTION_WIDTH = 98;
const styles = StyleSheet.create({
  action: { width: ACTION_WIDTH, paddingLeft: 10, justifyContent: 'center' },
  hide: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    backgroundColor: colors.brand.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.brand.line,
    borderRadius: 22,
  },
  icon: {
    width: 38, height: 38, borderRadius: 19,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.brand.surface,
  },
  pressed: { backgroundColor: colors.brand.secondary },
  text: { ...typography.label, color: colors.brand.ink },
});

export function HideActionLabel() {
  return (
    <>
      <View style={styles.icon}>
        <EyeOff size={20} color={colors.brand.ink} />
      </View>
      <Text style={styles.text}>Masquer</Text>
    </>
  );
}

export const hideActionStyles = { width: ACTION_WIDTH, action: styles.action, hide: styles.hide };
