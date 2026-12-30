import { useCallback } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { create } from 'zustand';
import { supabase } from '@/lib/supabase/client';
import { useAuthStore } from '@/state/auth';
import { persistStorage } from './persistStorage';

type Snapshot = { ids: ReadonlySet<string>; error: boolean; loaded: boolean };
const empty: Snapshot = { ids: new Set(), error: false, loaded: false };
const useStore = create<{ byUser: Record<string, Snapshot> }>(() => ({ byUser: {} }));
const owner = () => useAuthStore.getState().session?.user.id;
const key = (user: string) => 'hidden-events-v1-' + user;
const jobs = new Map<string, Promise<void>>();

// Serialize reads and writes per account. A late refresh must not undo a successful hide.
function enqueue(user: string, job: () => Promise<void>, writing = false) {
  const next = (jobs.get(user) ?? Promise.resolve())
    .catch(() => {})
    .then(async () => {
      if (owner() !== user) {
        if (writing) throw new Error('Compte modifié');
        return;
      }
      await job();
    });
  jobs.set(user, next);
  const done = () => {
    if (jobs.get(user) === next) jobs.delete(user);
  };
  void next.then(done, done);
  return next;
}

function publish(user: string, ids: ReadonlySet<string>, error = false) {
  const previous = useStore.getState().byUser[user];
  if (previous && previous.ids.size === ids.size && [...ids].every((id) => previous.ids.has(id))) {
    if (previous.error === error) return;
    ids = previous.ids;
  }
  useStore.setState((s) => ({ byUser: { ...s.byUser, [user]: { ids, error, loaded: true } } }));
}

async function readAll(user: string) {
  const ids = new Set<string>();
  let cursor = '';
  while (true) {
    let query = supabase
      .from('user_hidden_events')
      .select('event_id')
      .eq('user_id', user)
      .eq('hidden', true)
      .order('event_id')
      .limit(500);
    if (cursor) query = query.gt('event_id', cursor);
    const { data, error } = await query;
    if (error || !data) throw new Error('Lecture impossible');
    for (const row of data) ids.add(row.event_id);
    if (data.length < 500) return ids;
    cursor = data[data.length - 1].event_id;
  }
}

async function refresh(user: string) {
  if (!useStore.getState().byUser[user]) {
    try {
      const cached = JSON.parse((await persistStorage.getItem(key(user))) ?? 'null');
      if (Array.isArray(cached)) publish(user, new Set(cached.filter((id) => typeof id === 'string')));
    } catch {
      /* The server is authoritative. */
    }
  }
  try {
    const ids = await readAll(user);
    publish(user, ids);
    await persistStorage.setItem(key(user), JSON.stringify([...ids])).catch(() => {});
  } catch {
    publish(user, useStore.getState().byUser[user]?.ids ?? empty.ids, true);
  }
}

export function changeHiddenEvents(user: string, ids: string[], hidden: boolean) {
  return enqueue(user, async () => {
    if (!ids.length) return;
    const { error } = await supabase.rpc('set_events_hidden', { p_ids: ids, p_hidden: hidden });
    if (error || owner() !== user) throw new Error('Modification impossible');
    const next = new Set(useStore.getState().byUser[user]?.ids);
    for (const id of ids) {
      if (hidden) next.add(id);
      else next.delete(id);
    }
    publish(user, next);
    await persistStorage.setItem(key(user), JSON.stringify([...next])).catch(() => {});
  }, true);
}

export function useHiddenEvents() {
  const user = useAuthStore((s) => s.session?.user.id);
  const state = useStore((s) => (user ? (s.byUser[user] ?? empty) : empty));
  const reload = useCallback(() => {
    if (user) void enqueue(user, () => refresh(user));
  }, [user]);
  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      reload();
      const listener = AppState.addEventListener('change', (s) => {
        if (s === 'active') reload();
      });
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') reload();
      }, 60000);
      return () => {
        listener.remove();
        clearInterval(timer);
      };
    }, [user, reload]),
  );
  return { ...state, user, reload };
}
