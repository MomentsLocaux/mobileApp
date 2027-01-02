import React, { useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/components/ui/Button';
import { LUMIA_TOUR_LOCAL } from '@/constants/lumia';
import { colors, typography } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useAuthStore } from '@/state/auth';
import { acknowledgeHint, cancelAgendaHint, registerAgendaHint, type AgendaHint } from '@/services/agenda-intent';

export function FirstHeart({ closeStory }: { closeStory?: () => void }) {
  const [hint, setHint] = useState<AgendaHint | null>(null);
  const user = useAuthStore(s => s.session?.user.id);
  const reduced = useReduceMotion(true);
  useEffect(() => registerAgendaHint(setHint), []);
  useEffect(() => {
    if (hint && hint.user !== user) {
      cancelAgendaHint(hint.user, hint.eventId);
      setHint(null);
    }
  }, [hint, user]);
  if (!hint || hint.user !== user) return null;
  const close = () => { cancelAgendaHint(hint.user, hint.eventId); setHint(null); };
  const open = () => {
    close();
    closeStory?.();
    setTimeout(() => {
      if (useAuthStore.getState().session?.user.id === hint.user)
        router.push({ pathname: '/agenda', params: { day: hint.day } } as never);
    }, reduced ? 0 : 350);
  };
  return (
    <Modal visible transparent animationType={reduced ? 'none' : 'fade'}
      onShow={() => acknowledgeHint(hint)} onRequestClose={close}>
      <View style={styles.backdrop} accessibilityViewIsModal onAccessibilityEscape={close}>
        <ScrollView style={styles.panel} contentContainerStyle={styles.body} bounces={false}>
          <Image source={LUMIA_TOUR_LOCAL} style={styles.avatar} accessible={false} />
          <Text style={styles.name}>Lumia</Text>
          <Text accessibilityRole="header" style={styles.title}>Ton coup de cœur est dans ton agenda ❤️</Text>
          <Text style={styles.copy}>Les autres membres peuvent voir que cette sortie t’intéresse. Tu restes libre d’y aller ou non.</Text>
          <Button title="Voir mon agenda" fullWidth onPress={open} />
          <Pressable onPress={close} accessibilityRole="button" style={styles.close}><Text style={styles.name}>Compris</Text></Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(13,42,30,.46)', padding: 22, justifyContent: 'center', alignItems: 'center' },
  panel: { flexGrow: 0, width: '100%', maxWidth: 380, maxHeight: '86%', backgroundColor: colors.brand.page, borderRadius: 28 },
  body: { padding: 22, gap: 10, alignItems: 'center' },
  avatar: { width: 76, height: 76, borderRadius: 38 },
  name: { ...typography.label, color: colors.brand.forest },
  title: { ...typography.h4, color: colors.brand.ink, textAlign: 'center' },
  copy: { ...typography.body, color: colors.brand.forest, textAlign: 'center', marginBottom: 8 },
  close: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 24 },
});
