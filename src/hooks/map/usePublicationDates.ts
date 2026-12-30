import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { EventWithCreator } from '@/types/database';

// The viewport RPC omits published_at. Only enrich it when publication order is requested.
export function usePublicationDates(events: EventWithCreator[], enabled: boolean) {
  const [dates, setDates] = useState<Map<string, string>>(new Map());
  const missing = enabled
    ? events
        .filter((e) => e.published_at === undefined)
        .map((e) => e.id)
        .sort()
        .join(',')
    : '';
  useEffect(() => {
    if (!missing) return;
    const controller = new AbortController();
    const ids = missing.split(',');
    const fetchDates = async () => {
      const byId = new Map<string, string>();
      for (let offset = 0; offset < ids.length; offset += 100) {
        const { data, error } = await supabase
          .from('events')
          .select('id,published_at')
          .in('id', ids.slice(offset, offset + 100))
          .abortSignal(controller.signal);
        if (error || controller.signal.aborted) return;
        for (const row of data ?? []) if (row.published_at) byId.set(row.id, row.published_at);
      }
      if (!controller.signal.aborted) setDates(byId);
    };
    void fetchDates().catch(() => {
      /* Creation dates still provide a stable fallback offline. */
    });
    return () => controller.abort();
  }, [missing]);
  return useMemo(
    () =>
      enabled && dates.size
        ? events.map((event) =>
            !event.published_at && dates.has(event.id)
              ? { ...event, published_at: dates.get(event.id) }
              : event,
          )
        : events,
    [events, dates, enabled],
  );
}
