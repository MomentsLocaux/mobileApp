import { create } from 'zustand';

type TerritoryPinState = {
  ids: string[];
  revision: number;
  arm: (ids: string[], revision: number) => void;
  clear: () => void;
};

export const useTerritoryPinStore = create<TerritoryPinState>((set) => ({
  ids: [],
  revision: -1,
  arm: (ids, revision) => set({ ids: ids.filter(Boolean), revision }),
  clear: () => set({ ids: [], revision: -1 }),
}));
