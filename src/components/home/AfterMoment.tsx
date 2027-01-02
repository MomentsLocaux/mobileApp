import React, { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { features } from '@/config/features';
import { colors, spacing, typography } from '@/constants/theme';
import { readLivedIds, readAnsweredIds, answerMoment } from '@/services/agenda-memories';
import { useAuthStore } from '@/state/auth';
import type { EventWithCreator } from '@/types/database';

export function useUnansweredMoment(owner: string, recent: EventWithCreator | null) {
  const [unanswered, setUnanswered] = useState<string>();
  const id = recent?.id;
  useFocusEffect(useCallback(() => {
    let active = true;

    if (owner && id) {
      void Promise.all([readLivedIds(owner), readAnsweredIds(owner)]).then(([lived, answered]) => {
        if (active) setUnanswered(!lived.includes(id) && !answered.includes(id) ? owner + '/' + id : undefined);
      }).catch(() => undefined);
    }
    return () => { active = false; };
  }, [owner, id]));
  return recent && unanswered === owner + '/' + id ? recent : null;
}

export function AfterMoment({ event, owner, onDone }: {
  event: EventWithCreator; owner: string; onDone: () => void;
}) {
  const router = useRouter();
  const busy = useRef(false);
  const [accepted, setAccepted] = useState(false);
  const respond = async (yes: boolean) => {
    if (busy.current || useAuthStore.getState().session?.user.id !== owner) return;
    busy.current = true;
    try {
      await answerMoment(owner, event.id, yes);
      if (useAuthStore.getState().session?.user.id !== owner) return;
      if (yes) setAccepted(true);
      else onDone();
    } catch {
      Alert.alert('Réponse non enregistrée', 'Réessaie dans un instant.');
    } finally { busy.current = false; }
  };
  return <View style={styles.card}>
    <Text style={styles.title}>{accepted ? 'Dans tes moments vécus' : 'Tu y étais ?'}</Text>
    <Text style={styles.event} numberOfLines={2}>{event.title}</Text>
    <Text style={styles.detail}>{accepted && features.eventAlbum
      ? 'Une note, une photo ou un commentaire ? Ouvre l’album pour partager ton souvenir.'
      : 'Ta réponse reste privée sur cet appareil.'}</Text>
    <View style={styles.row}>
      {(!accepted || features.eventAlbum) &&
        <Pressable style={styles.primary} accessibilityRole="button"
          onPress={() => {
            if (!accepted) void respond(true);
            else { onDone(); router.push(`/events/${event.id}/album` as never); }
          }}>
          <Text style={styles.label}>{accepted ? 'Ouvrir l’album' : 'J’y étais'}</Text>
        </Pressable>}
      <Pressable style={styles.other} accessibilityRole="button" onPress={() => accepted ? onDone() : void respond(false)}>
        <Text style={styles.label}>{accepted ? 'Fermer' : 'Finalement, non'}</Text>
      </Pressable>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  card: { marginHorizontal: spacing.l, borderRadius: 22, padding: 18, gap: 7, backgroundColor: colors.brand.surfaceMuted },
  title: { ...typography.h5, color: colors.brand.ink },
  event: { ...typography.bodyBold, color: colors.brand.text },
  detail: { ...typography.bodySmall, color: colors.brand.forest },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  primary: { minHeight: 44, justifyContent: 'center', backgroundColor: colors.brand.secondary, paddingHorizontal: 16, borderRadius: 22 },
  other: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 },
  label: { ...typography.label, color: colors.brand.ink },
});
