import { create } from 'zustand';
import { DISCOVERY_DEFAULT_RADIUS_KM } from '../constants/filters';

export type HomeMapFocus = {
  latitude: number;
  longitude: number;
  radiusKm: number;
};

/** One-shot Home → Map recadrage. Filters live in `discoveryFiltersStore`. */
export interface HomeMapTransfer {
  id: string;
  createdAt: number;
  focus: HomeMapFocus | null;
}

interface MapTransferState {
  homeTransfer: HomeMapTransfer | null;
  setHomeTransfer: (focus?: HomeMapFocus | null) => HomeMapTransfer;
  clearHomeTransfer: () => void;
}

function finiteFocus(focus?: HomeMapFocus | null): HomeMapFocus | null {
  if (!focus) return null;
  if (!Number.isFinite(focus.latitude) || !Number.isFinite(focus.longitude)) return null;
  const radiusKm = Number.isFinite(focus.radiusKm) && focus.radiusKm > 0
    ? focus.radiusKm
    : DISCOVERY_DEFAULT_RADIUS_KM;
  return { latitude: focus.latitude, longitude: focus.longitude, radiusKm };
}

export const useMapTransferStore = create<MapTransferState>((set) => ({
  homeTransfer: null,
  setHomeTransfer: (focus) => {
    const transfer: HomeMapTransfer = {
      id: `home-map-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: Date.now(),
      focus: finiteFocus(focus),
    };
    set({ homeTransfer: transfer });
    return transfer;
  },
  clearHomeTransfer: () => set({ homeTransfer: null }),
}));
