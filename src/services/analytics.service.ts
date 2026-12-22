import { useAuthStore } from '@/state/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase/client';
import {
  createAnalyticsId,
  enqueueAnalyticsEvent,
  isAnalyticsEventName,
  sanitizeAnalyticsProps,
  takeAnalyticsBatch,
  type AnalyticsEventName,
  type AnalyticsProps,
  type QueuedAnalyticsEvent,
} from '@/utils/analytics-events';

const QUEUE_KEY = 'analytics_queue_v1';
const OPT_OUT_KEY = 'analytics_opt_out';

let sessionId = createAnalyticsId();
let sessionStartedAt = Date.now();
let optedOut: boolean | null = null;
const owner = () => useAuthStore.getState().session?.user.id;
const sending = new Set<string>();
let storageTail = Promise.resolve();
const serial = <T>(work: () => Promise<T>) => {
  const next = storageTail.then(work);
  storageTail = next.then(() => undefined, () => undefined);
  return next;
};

// A v1 queue has no owner. Never attribute old events to the next login.
async function readQueue(user: string): Promise<QueuedAnalyticsEvent[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return parsed?.owner === user && Array.isArray(parsed.events) ? parsed.events : [];
  } catch { return []; }
}

async function writeQueue(user: string, events: QueuedAnalyticsEvent[]) {
  if (!events.length) return AsyncStorage.removeItem(QUEUE_KEY);
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify({ owner: user, events }));
}

async function loadOptOut(): Promise<boolean> {
  if (optedOut != null) return optedOut;
  const stored = await AsyncStorage.getItem(OPT_OUT_KEY);
  optedOut ??= stored === '1';
  return optedOut;
}

export const AnalyticsService = {
  currentSessionId(): string {
    return sessionId;
  },

  startSession() {
    sessionId = createAnalyticsId();
    sessionStartedAt = Date.now();
  },

  sessionDurationSeconds(): number {
    return Math.max(0, Math.min(86_400, Math.floor((Date.now() - sessionStartedAt) / 1000)));
  },

  async isOptedOut(): Promise<boolean> {
    return loadOptOut();
  },

  async setOptOut(value: boolean): Promise<void> {
    optedOut = value;
    const user = owner();
    await serial(async () => {
      await AsyncStorage.setItem(OPT_OUT_KEY, value ? '1' : '0');
      if (value) await AsyncStorage.removeItem(QUEUE_KEY);
    });
    try {
      const { data } = await supabase.auth.getUser();
      if (!data.user || data.user.id !== user || value !== optedOut) return;
      await supabase
        .from('user_preferences')
        .update({ analytics_opt_out: value } as never)
        .eq('user_id', data.user.id);
    } catch {
      // The column arrives with the migration. The local flag already applies.
    }
  },

  track(name: AnalyticsEventName, props?: AnalyticsProps) {
    if (!isAnalyticsEventName(name)) return;
    const safe = sanitizeAnalyticsProps(name, props);
    if (!safe) return;
    const event: QueuedAnalyticsEvent = {
      client_event_id: createAnalyticsId(),
      session_id: sessionId,
      name,
      props: safe,
      created_at: new Date().toISOString(),
    };
    const user = owner();
    if (!user || optedOut) return;
    void serial(async () => {
      if (await loadOptOut() || owner() !== user) return;
      await writeQueue(user, enqueueAnalyticsEvent(await readQueue(user), event));
    }).then(() => AnalyticsService.flush()).catch(() => undefined);
  },

  async flush(): Promise<void> {
    const user = owner();
    if (!user || sending.has(user)) return;
    sending.add(user);
    try {
      while (user === owner() && !optedOut) {
        const queue = await serial(() => readQueue(user));
        if (!queue.length || await loadOptOut() || owner() !== user) return;
        const { batch } = takeAnalyticsBatch(queue);
        const { data } = await supabase.auth.getSession();
        if (data.session?.user.id !== user || owner() !== user || optedOut) return;
        const { error } = await supabase.rpc('track_analytics_events', { p_events: batch })
          .setHeader('Authorization', 'Bearer ' + data.session.access_token);
        if (error) return;
        // Acknowledge only what was sent. Other events can arrive during the request.
        const sent = new Set(batch.map(row => row.client_event_id));
        await serial(async () => {
          const pending = await readQueue(user);
          if (owner() === user && !optedOut) {
            await writeQueue(user, pending.filter(row => !sent.has(row.client_event_id)));
          }
        });
      }
    } catch {
      // The next foreground event retries the same ids.
    } finally {
      sending.delete(user);
    }
  },
};
