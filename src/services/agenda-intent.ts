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

export type AgendaHint = { user: string; eventId: string; day: string; presenter?: Presenter };
type Presenter = (hint: AgendaHint | null) => void;
const presenters: Presenter[] = [];
const seen = new Set<string>();
const checking = new Map<string, AgendaHint>();
const hintKey = (user: string) => 'agenda-hint-v1-' + user;

export function registerAgendaHint(show: Presenter) {
  presenters.push(show);
  return () => {
    const index = presenters.indexOf(show);
    if (index >= 0) presenters.splice(index, 1);
    for (const [user, hint] of checking) {
      if (hint.presenter === show) checking.delete(user);
    }
  };
}

export function acknowledgeHint(hint: AgendaHint) {
  if (checking.get(hint.user) !== hint || useAuthStore.getState().session?.user.id !== hint.user) return;
  seen.add(hint.user);
  checking.delete(hint.user);
  void persistStorage.setItem(hintKey(hint.user), '1').catch(() => undefined);
}

export function cancelAgendaHint(user: string, eventId: string) {
  const request = checking.get(user);
  if (request?.eventId === eventId) {
    checking.delete(user);
    request.presenter?.(null);
  }
}

export async function offerAgenda(user: string, eventId: string, startsAt: string) {
  if (seen.has(user) || checking.has(user) || !Number.isFinite(Date.parse(startsAt))) return;
  const request: AgendaHint = { user, eventId, day: toLocalDateKey(new Date(startsAt)) };
  checking.set(user, request);
  try {
    if (await persistStorage.getItem(hintKey(user))) {
      seen.add(user);
      return;
    }
    if (checking.get(user) !== request || useAuthStore.getState().session?.user.id !== user) return;
    request.presenter = presenters.at(-1);
    request.presenter?.(request);
  } finally {
    if (!request.presenter && checking.get(user) === request) checking.delete(user);
  }
}
