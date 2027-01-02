import { router } from 'expo-router';
import Toast from 'react-native-toast-message';
import { useAuthStore } from '@/state/auth';
import { persistStorage } from '@/store/persistStorage';
import { createAgendaHints } from '@/utils/first-heart';
export type { AgendaHint } from '@/utils/first-heart';

// Sessions can change while the login screen is open. Never replay a toggle automatically.
let pending: { id: string; until: number } | undefined;

export function rememberAgendaIntent(id?: string) {
  pending = id ? { id, until: Date.now() + 15 * 60_000 } : undefined;
}

export function resumeAgendaIntent() {
  const request = pending;
  pending = undefined;
  if (!request || request.until < Date.now()) return;
  Toast.show({
    type: 'info', text1: 'Retrouver ta sortie', text2: 'Toucher pour reprendre l’ajout à ton agenda',
    visibilityTime: 7000,
    onPress: () => { Toast.hide(); router.push(`/events/${request.id}` as never); },
  });
}

export const { registerAgendaHint, acknowledgeHint, cancelAgendaHint, offerAgenda } = createAgendaHints({
  current: () => useAuthStore.getState().session?.user.id,
  read: key => persistStorage.getItem(key),
  save: key => persistStorage.setItem(key, '1'),
});
