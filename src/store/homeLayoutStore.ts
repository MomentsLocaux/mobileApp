import { useCallback } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { create } from 'zustand';
import { persistStorage } from './persistStorage';
import { useAuthStore } from '@/state/auth';
import { PreferencesService } from '@/services/preferences.service';
import { parseLayout, presetLayout, type HomeLayout } from '@/utils/home-preferences';

const useLayouts = create<{ entries: Record<string, HomeLayout> }>(() => ({ entries: {} }));
const read = (owner: string) => useLayouts.getState().entries[owner];
const key = (owner: string) => 'home-widgets-v2-' + owner;
const publish = (owner: string, layout: HomeLayout) =>
  useLayouts.setState(({ entries }) => ({ entries: { ...entries, [owner]: layout } }));
const writes = new Map<string, Promise<void>>();
function persist(owner: string, layout: HomeLayout) {
  const job = (writes.get(owner) ?? Promise.resolve())
    .catch(() => {})
    .then(() => persistStorage.setItem(key(owner), JSON.stringify(layout)));
  writes.set(owner, job);
  return job;
}

async function hydrate(owner: string) {
  if (read(owner)) return;
  let layout = null;
  try {
    const raw =
      (await persistStorage.getItem(key(owner))) ??
      (await persistStorage.getItem('home-widgets-v1-' + owner));
    if (raw) layout = parseLayout(JSON.parse(raw));
  } catch {
    /* Corrupt or inaccessible storage must not block the remote copy. */
  }
  if (!read(owner)) publish(owner, layout ?? presetLayout());
}

const saving = new Set<string>();
const syncing = new Map<string, Promise<void>>();
function sync(owner: string) {
  if (owner === 'guest') return;
  if (syncing.has(owner)) return;
  let initial = read(owner);
  const task = (async () => {
    const remote = await PreferencesService.readHomeLayout(owner);
    if (read(owner) !== initial || saving.has(owner)) return;
    if (remote && remote.updatedAt >= initial.updatedAt) {
      if (JSON.stringify(remote) !== JSON.stringify(initial)) {
        initial = remote;
        publish(owner, remote);
        await persist(owner, remote);
      }
    } else if (initial.updatedAt > 0) {
      await PreferencesService.writeHomeLayout(owner, initial, remote?.updatedAt);
    }
  })()
    .catch(() => {
      // Offline or awaiting schema deployment. Local changes retry on focus.
    })
    .finally(() => {
      syncing.delete(owner);
      if (read(owner) !== initial && read(owner).updatedAt > initial.updatedAt) sync(owner);
    });
  syncing.set(owner, task);
}

export function useHomeLayout(enabled = true) {
  const owner = useAuthStore((state) => state.user?.id ?? state.profile?.id ?? 'guest');
  const initialized = useAuthStore((state) => state.initialized);
  const layout = useLayouts((state) => state.entries[owner]);
  useFocusEffect(
    useCallback(() => {
      if (!enabled || !initialized) return;
      let active = true;
      const refresh = () =>
        void hydrate(owner).then(() => {
          if (active) sync(owner);
        });
      refresh();
      const listener = AppState.addEventListener('change', (state) => {
        if (state === 'active') refresh();
      });
      return () => {
        active = false;
        listener.remove();
      };
    }, [owner, enabled, initialized]),
  );
  const save = useCallback(
    async (draft: HomeLayout) => {
      const next = { ...draft, updatedAt: Math.max(Date.now(), read(owner).updatedAt + 1) };
      saving.add(owner);
      try {
        await persist(owner, next);
        publish(owner, next);
      } finally {
        saving.delete(owner);
      }
      sync(owner);
    },
    [owner],
  );
  return { owner, layout: initialized ? layout : undefined, save };
}
