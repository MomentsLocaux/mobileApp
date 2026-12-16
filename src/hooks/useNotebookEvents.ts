import { useEffect, useState } from 'react';
import { EventsService } from '@/services/events.service';
import type { EventWithCreator } from '@/types/database';

// Use the dated overview, since the current viewport pool can omit later dates.
export function useNotebookEvents(ids?: string[]) {
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{ ids: string[]; events: EventWithCreator[]; error: string | null }>();
  useEffect(() => {
    if (!ids?.length) return;
    let active = true;
    const selection = ids.slice(0, 5);
    void EventsService.getEventsByIds(selection).then(items => {
      if (!active) return;
      const order = new Map(selection.map((id, i) => [id, i]));
      const events = [...items].sort((a, b) => order.get(a.id)! - order.get(b.id)!);
      if (!events.length) throw new Error();
      setResult({ ids, events, error: null });
    }).catch(() => {
      if (active) setResult({ ids, events: [], error: 'Impossible de charger les sorties pour cette date.' });
    });
    return () => { active = false; };
  }, [ids, attempt]);
  const current = result?.ids === ids ? result : undefined;
  return {
    events: current?.events ?? [],
    loading: !!ids?.length && !current,
    error: current?.error ?? null,
    retry: () => { setResult(undefined); retry(n => n + 1); },
  };
}
