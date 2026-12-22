import { router } from 'expo-router';
import Toast from 'react-native-toast-message';
import { useAuthStore } from '@/state/auth';
import { persistStorage } from '@/store/persistStorage';
import { toLocalDateKey } from '@/utils/agenda';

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

const showing = new Set<string>();
export async function offerAgenda(user: string, startsAt: string) {
  const key = 'agenda-hint-v1-' + user;
  if (showing.has(key) || !Number.isFinite(Date.parse(startsAt))) return;
  showing.add(key);
  try {
    if (await persistStorage.getItem(key)) return;
    if (useAuthStore.getState().session?.user.id !== user) return;
    const day = toLocalDateKey(new Date(startsAt));
    Toast.show({
      type: 'success', text1: 'Moment enregistré', text2: 'Toucher pour voir mon agenda',
      visibilityTime: 6000,
      onPress: () => {
        Toast.hide();
        if (useAuthStore.getState().session?.user.id === user) {
          router.push({ pathname: '/agenda', params: { day } } as never);
        }
      },
    });
    await persistStorage.setItem(key, '1');
  } finally { showing.delete(key); }
}
