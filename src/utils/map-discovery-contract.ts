/**
 * Home/Map discovery contract helpers.
 * Keep browse vs search vs handoff rules in one place so map.tsx cannot drift.
 */

import { DISCOVERY_DEFAULT_RADIUS_KM } from '../constants/filters';
import type { EventFilters } from '../types/filters';
import type { DiscoveryPlaceFilter } from './discovery-filters';

export function isDiscoverySearchActive(
  searchApplied: boolean,
  hasSearchCriteria: boolean
): boolean {
  return searchApplied && hasSearchCriteria;
}

export function resolveMapHandoffMode(options: {
  searchApplied: boolean;
  hasSearchCriteria: boolean;
}): 'browse' | 'search' {
  return isDiscoverySearchActive(options.searchApplied, options.hasSearchCriteria)
    ? 'search'
    : 'browse';
}

type MapCoords = { latitude: number; longitude: number };

function searchCenter(
  place: DiscoveryPlaceFilter,
  userLocation: MapCoords | null
): MapCoords | null {
  if (place.center) {
    return { latitude: place.center.latitude, longitude: place.center.longitude };
  }
  if (place.radiusKm !== undefined && userLocation) {
    return userLocation;
  }
  return null;
}

function effectiveRadiusKm(
  place: DiscoveryPlaceFilter,
  userLocation: MapCoords | null
): number | undefined {
  if (!searchCenter(place, userLocation)) return undefined;
  if (place.radiusKm !== undefined) {
    return place.radiusKm > 0 ? place.radiusKm : DISCOVERY_DEFAULT_RADIUS_KM;
  }
  return DISCOVERY_DEFAULT_RADIUS_KM;
}

/** Camera target for Home → Map: same circle Home used, then Map refetches that viewport. */
export function resolveHomeMapRadiusTarget(options: {
  searchActive: boolean;
  place: DiscoveryPlaceFilter;
  userLocation: MapCoords | null;
}): (MapCoords & { radiusKm: number }) | null {
  const { searchActive, place, userLocation } = options;

  if (searchActive) {
    const center = searchCenter(place, userLocation) ?? userLocation;
    const radiusKm =
      effectiveRadiusKm(place, userLocation) ??
      (center
        ? place.radiusKm && place.radiusKm > 0
          ? place.radiusKm
          : DISCOVERY_DEFAULT_RADIUS_KM
        : undefined);
    if (!center || radiusKm === undefined) return null;
    return { latitude: center.latitude, longitude: center.longitude, radiusKm };
  }

  const center = place.center ?? userLocation;
  if (!center) return null;
  return {
    latitude: center.latitude,
    longitude: center.longitude,
    radiusKm: place.radiusKm ?? DISCOVERY_DEFAULT_RADIUS_KM,
  };
}

export function shouldRefetchViewportOnTabFocus(options: {
  bootstrapped: boolean;
  hasNewTransfer: boolean;
  hasNewSearchRevision: boolean;
}): boolean {
  if (options.hasNewTransfer || options.hasNewSearchRevision) return true;
  return !options.bootstrapped;
}

/** Last-visit snapshot must not override a live Home/Map search or recadrage ping. */
export function shouldUseMapLastVisitCamera(options: {
  searchActive: boolean;
  hasPendingHomeTransfer: boolean;
}): boolean {
  return !options.searchActive && !options.hasPendingHomeTransfer;
}

/** Preserve first-seen order across Home pins, Map sheet, then snapshots. */
export function collectDiscoveryHandoffEventIds(
  groups: (readonly string[] | null | undefined)[]
): string[] {
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const group of groups) {
    if (!group) continue;
    for (const id of group) {
      if (!id || seen.has(id)) continue;
      seen.add(id);
      ids.push(id);
    }
  }
  return ids;
}

/** Camera identity of the applied discovery place, used to detect a Home zone change. */
export function discoveryPlaceCameraKey(place: DiscoveryPlaceFilter): string {
  const latitude = place.center?.latitude;
  const longitude = place.center?.longitude;
  const latKey = typeof latitude === 'number' && Number.isFinite(latitude) ? latitude.toFixed(5) : '';
  const lonKey = typeof longitude === 'number' && Number.isFinite(longitude) ? longitude.toFixed(5) : '';
  return `${latKey}:${lonKey}:${place.radiusKm ?? ''}`;
}

/** Expo Router may keep a blank or array `focus` param after a Home handoff. */
export function normalizeMapFocusParam(
  focus: string | string[] | undefined
): string | undefined {
  const value = Array.isArray(focus) ? focus[0] : focus;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/** Recadrage when Home published a new ping, a new applied search, or a new zone. */
export function shouldApplyPendingHomeRecadrage(options: {
  mapReady: boolean;
  transferId: string | null | undefined;
  appliedTransferId: string | null;
  searchActive: boolean;
  searchRevision: number;
  focusedSearchRevision: number | null;
  placeChanged?: boolean;
}): boolean {
  if (!options.mapReady) return false;
  if (options.transferId && options.transferId !== options.appliedTransferId) return true;
  if (options.placeChanged) return true;
  if (options.searchActive && options.focusedSearchRevision !== options.searchRevision) {
    return true;
  }
  return false;
}

export function shouldPublishViewportToMap(options: {
  frozen: boolean;
  sheetStatus: string;
  ignoreFreeze?: boolean;
}): boolean {
  if (options.ignoreFreeze) return true;
  if (options.sheetStatus === 'singleEvent') return false;
  if (options.frozen) return false;
  return true;
}

/** Date presets / ranges apply in browse refine and in search; query stays search-only. */
export function shouldApplyWhenFilters(
  searchActive: boolean,
  filters?: Pick<EventFilters, 'time' | 'startDate' | 'endDate'>
): boolean {
  if (searchActive) return true;
  return Boolean(filters?.time || filters?.startDate || filters?.endDate);
}

export function resolveMapClientFilters(
  filters: EventFilters,
  searchActive: boolean,
  useHomeRadius = false,
): EventFilters {
  const content: EventFilters = {
    category: filters.category,
    categories: filters.categories,
    subcategory: filters.subcategory,
    subcategories: filters.subcategories,
    tags: filters.tags,
    duration: filters.duration,
    includePast: true,
  };
  if (!shouldApplyWhenFilters(searchActive, filters)) {
    return content;
  }
  return {
    ...content,
    ...(searchActive && useHomeRadius ? {
      centerLat: filters.centerLat, centerLon: filters.centerLon, radiusKm: filters.radiusKm,
    } : {}),
    includePast: filters.includePast,
    time: filters.time,
    startDate: filters.startDate,
    endDate: filters.endDate,
    name: searchActive ? filters.name : undefined,
  };
}

/** Chip "search this area" keeps what/when filters; only the geographic lock is released. */
export function shouldResetCriteriaOnAreaSearch(): boolean {
  return false;
}

/** Programmatic camera moves refresh the viewport only when callers opt in. */
export function resolvePendingProgrammaticRefresh(refreshAfter?: boolean): boolean {
  return refreshAfter === true;
}

export type UnitCardCloseCameraAction = 'restore-snapshot' | 'keep-and-refresh' | 'keep';

/**
 * Pin taps restore the pre-card camera. A Home / fiche "see on map" handoff
 * must keep the landed camera and reload that viewport instead.
 */
export function resolveUnitCardCloseCameraAction(options: {
  openedViaFocusHandoff: boolean;
  restoreRequested: boolean;
  hasSnapshot: boolean;
}): UnitCardCloseCameraAction {
  if (options.openedViaFocusHandoff) return 'keep-and-refresh';
  if (options.restoreRequested && options.hasSnapshot) return 'restore-snapshot';
  return 'keep';
}
