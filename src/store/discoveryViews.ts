import { create } from 'zustand';
import { useAuthStore } from '@/state/auth';
import { supabase } from '@/lib/supabase/client';
import { persistStorage } from './persistStorage';

type Source = 'carousel' | 'detail' | 'heart' | 'share';
type Views = Record<string, number>;
const history = create<Record<string, Views>>(() => ({}));
const empty: Views = {};
const ttl = 60 * 86400000;
const guestKey = 'guest-discovery-views-v1';
const owner = () => useAuthStore.getState().session?.user.id ?? 'guest';
let guestReady: Promise<void> | undefined;
let writes = Promise.resolve();

function merge(key: string, incoming: Views) {
  const cutoff = Date.now() - ttl;
  const next = { ...history.getState()[key] };
  for (const [id, at] of Object.entries(incoming)) {
    if (Number.isFinite(at) && at > cutoff) next[id] = Math.max(next[id] || 0, at);
  }
  for (const id of Object.keys(next)) if (next[id] <= cutoff) delete next[id];
  history.setState({ [key]: next });
  return next;
}

function hydrateGuest() {
  return (guestReady ??= persistStorage
    .getItem(guestKey)
    .then((raw) => {
      if (raw) merge('guest', JSON.parse(raw));
    })
    .catch(() => {}));
}

export function useDiscoveryViews() {
  const key = useAuthStore((s) => s.session?.user.id ?? 'guest');
  return history((s) => s[key] ?? empty);
}

export async function readDiscoveryViews(key: string, signal: AbortSignal) {
  if (key === 'guest') await hydrateGuest();
  const views: Views = {};
  if (key !== 'guest') {
    let cursor = '';
    for (;;) {
      let query = supabase
        .from('user_event_discovery_views')
        .select('event_id,last_viewed_at')
        .eq('user_id', key)
        .gte('last_viewed_at', new Date(Date.now() - ttl).toISOString())
        .order('event_id')
        .limit(500);
      if (cursor) query = query.gt('event_id', cursor);
      const { data, error } = await query.abortSignal(signal);
      if (error || !data || signal.aborted) break;
      for (const row of data) views[row.event_id] = Date.parse(row.last_viewed_at);
      if (data.length < 500) break;
      cursor = data[data.length - 1].event_id;
    }
  }
  return merge(key, views);
}

export function markDiscoveryView(id: string, source: Source) {
  if (!id) return;
  const key = owner();
  merge(key, { [id]: Date.now() });
  if (key === 'guest') {
    writes = writes
      .then(hydrateGuest)
      .then(() => persistStorage.setItem(guestKey, JSON.stringify(history.getState().guest)))
      .catch(() => {});
  } else {
    void Promise.resolve(supabase.rpc('mark_discovery_view', { p_event_id: id, p_source: source })).catch(
      () => {
        /* Keep the local seen state when offline. */
      },
    );
  }
}
