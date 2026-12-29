import { create } from 'zustand';
import type { EventWithCreator } from '@/types/database';
import { EVENT_CACHE_BULK_LIMIT } from './eventCache';

type TerritoryPinState = {
  ids: string[];
  revision: number;
  // Large selections can exceed the preview cache. Keep references only for this search.
  selection: EventWithCreator[];
  arm: (events: EventWithCreator[], revision: number) => void;
  clear: () => void;
};

export function selectedEvents(pin: TerritoryPinState, cached: EventWithCreator[]) {
  if (!pin.selection.length || cached.length === pin.ids.length) return cached;
  const byId = new Map(cached.map((event) => [event.id, event]));
  return pin.selection.map((event) => byId.get(event.id) ?? event);
}

export const useTerritoryPinStore = create<TerritoryPinState>((set) => ({
  ids: [],
  revision: -1,
  selection: [],
  arm: (events, revision) =>
    set({
      ids: events.map((event) => event.id),
      selection: events.length > EVENT_CACHE_BULK_LIMIT ? events : [],
      revision,
    }),
  clear: () => set({ ids: [], revision: -1, selection: [] }),
}));
