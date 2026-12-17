import { create } from 'zustand';

/** One-shot Home → Map recadrage. Filters live in `discoveryFiltersStore`. */
export interface HomeMapTransfer {
  id: string;
  createdAt: number;
  openSearch?: boolean;
}

interface MapTransferState {
  homeTransfer: HomeMapTransfer | null;
  setHomeTransfer: (options?: { openSearch?: boolean }) => HomeMapTransfer;
  clearHomeTransfer: () => void;
}

export const useMapTransferStore = create<MapTransferState>((set) => ({
  homeTransfer: null,
  setHomeTransfer: (options) => {
    const transfer: HomeMapTransfer = {
      id: `home-map-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: Date.now(),
      openSearch: options?.openSearch,
    };
    set({ homeTransfer: transfer });
    return transfer;
  },
  clearHomeTransfer: () => set({ homeTransfer: null }),
}));
