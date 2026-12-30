import type { EventTimeScope } from '@/utils/event-time-scope';
import type { MapBounds } from '@/types/map-events';
import { getBoundsFromRadiusKm } from './search-helpers';
import { isQueryTimeoutError } from './query-timeout';

type BboxParams = {
  ne: [number, number];
  sw: [number, number];
  limit: number;
};

export const RPC_CLIENT_TIMEOUT_MS = 4000;
export const MAX_MAP_BBOX_DIAMETER_KM = 300;
/**
 * Auto-zoom target after tapping "zone trop large" (~40 km radius, same
 * scale as the "À proximité" search). Kept far below the 300 km fetch cap so
 * the camera actually moves when the viewport was only slightly oversized.
 */
export const MAP_BBOX_TIGHTEN_DIAMETER_KM = 80;
/**
 * The search modal counts events inside the radius bbox. Fitting that bbox
 * with screen padding opens the map about 10% wider, so the map count runs
 * ahead. Frame 90% of the radius so the visible window lands on the same area.
 */
export const MAP_DISPLAY_WINDOW_SCALE = 0.9;

export function getRadiusCameraBounds(latitude: number, longitude: number, radiusKm: number, exact: boolean) {
  const bounds = getBoundsFromRadiusKm(latitude, longitude, radiusKm);
  return exact ? bounds : scaleMapBoundsAroundCenter(bounds, MAP_DISPLAY_WINDOW_SCALE);
}

const KM_PER_LATITUDE_DEGREE = 111;

/**
 * Approximate the longest side of a bbox in kilometres. This deliberately uses
 * the same 111 km/degree convention as `getBoundsFromRadiusKm`, so a 150 km
 * radius produces a 300 km bbox and remains exactly on the accepted boundary.
 */
export function getMapBoundsCenter(bounds: MapBounds): {
  latitude: number;
  longitude: number;
} {
  return {
    latitude: (bounds.ne[1] + bounds.sw[1]) / 2,
    longitude: (bounds.ne[0] + bounds.sw[0]) / 2,
  };
}

export function getMapBoundsDiameterKm(bounds: MapBounds): number {
  const latitudeSpanKm = Math.abs(bounds.ne[1] - bounds.sw[1]) * KM_PER_LATITUDE_DEGREE;
  const middleLatitude = (bounds.ne[1] + bounds.sw[1]) / 2;
  const longitudeSpanDegrees = Math.abs(bounds.ne[0] - bounds.sw[0]);
  const longitudeSpanKm =
    longitudeSpanDegrees *
    KM_PER_LATITUDE_DEGREE *
    Math.max(Math.cos((middleLatitude * Math.PI) / 180), 0.1);
  return Math.max(latitudeSpanKm, longitudeSpanKm);
}

export function isMapBoundsTooLarge(
  bounds: MapBounds,
  maxDiameterKm = MAX_MAP_BBOX_DIAMETER_KM
): boolean {
  return getMapBoundsDiameterKm(bounds) > maxDiameterKm + 0.01;
}

/**
 * Scale a bbox around its center until its longest side is at most
 * `maxDiameterKm`. Bounds that are already small enough are returned as-is.
 */
/** Scale a bbox around its center. 0.9 brings each edge 10% closer. */
export function scaleMapBoundsAroundCenter(bounds: MapBounds, scale: number): MapBounds {
  if (!(scale > 0) || !Number.isFinite(scale)) return bounds;
  const centerLon = (bounds.ne[0] + bounds.sw[0]) / 2;
  const centerLat = (bounds.ne[1] + bounds.sw[1]) / 2;
  const halfLon = Math.abs(bounds.ne[0] - bounds.sw[0]) * 0.5 * scale;
  const halfLat = Math.abs(bounds.ne[1] - bounds.sw[1]) * 0.5 * scale;
  return {
    sw: [centerLon - halfLon, centerLat - halfLat],
    ne: [centerLon + halfLon, centerLat + halfLat],
  };
}

export function shrinkMapBoundsToMaxDiameter(
  bounds: MapBounds,
  maxDiameterKm = MAP_BBOX_TIGHTEN_DIAMETER_KM
): MapBounds {
  const diameterKm = getMapBoundsDiameterKm(bounds);
  if (!(diameterKm > 0) || !Number.isFinite(diameterKm) || !(maxDiameterKm > 0)) {
    return bounds;
  }
  if (diameterKm <= maxDiameterKm + 0.01) return bounds;

  const scale = maxDiameterKm / diameterKm;
  const centerLon = (bounds.ne[0] + bounds.sw[0]) / 2;
  const centerLat = (bounds.ne[1] + bounds.sw[1]) / 2;
  const halfLon = Math.abs(bounds.ne[0] - bounds.sw[0]) * 0.5 * scale;
  const halfLat = Math.abs(bounds.ne[1] - bounds.sw[1]) * 0.5 * scale;

  return {
    sw: [centerLon - halfLon, centerLat - halfLat],
    ne: [centerLon + halfLon, centerLat + halfLat],
  };
}

const MAX_BOTTOM_OVERLAY_COVER_RATIO = 0.85;

const MAP_EDGE_MARGIN = 18;

/** The map already starts below the search header. Inset the area above the sheet. */
export function insetMapBoundsForBottomOverlay(
  bounds: MapBounds,
  options: { mapWidthPx: number; mapHeightPx: number; overlayBottomPx: number }
): MapBounds {
  const { mapWidthPx, mapHeightPx, overlayBottomPx } = options;
  if (!(mapWidthPx > 0 && mapHeightPx > 0)) return bounds;

  const coverRatio = Math.min(Math.max(0, overlayBottomPx / mapHeightPx), MAX_BOTTOM_OVERLAY_COVER_RATIO);
  const lonSpan = bounds.ne[0] - bounds.sw[0];
  const latSpan = bounds.ne[1] - bounds.sw[1];
  if (!(lonSpan > 0 && latSpan > 0)) return bounds;

  // Keep the search window non-empty even during compact layout transitions.
  const dx = lonSpan * Math.min(MAP_EDGE_MARGIN / mapWidthPx, 0.25);
  const dy = latSpan * Math.min(MAP_EDGE_MARGIN / mapHeightPx, (1 - coverRatio) / 4);
  return {
    ne: [bounds.ne[0] - dx, bounds.ne[1] - dy],
    sw: [bounds.sw[0] + dx, bounds.sw[1] + latSpan * coverRatio + dy],
  };
}

/** Ignore tiny camera settle differences when deciding whether a searched area changed. */
export function haveMapBoundsMeaningfullyChanged(
  committed: MapBounds | null,
  visible: MapBounds
): boolean {
  if (!committed) return true;
  const committedWidth = Math.max(Math.abs(committed.ne[0] - committed.sw[0]), 1e-6);
  const committedHeight = Math.max(Math.abs(committed.ne[1] - committed.sw[1]), 1e-6);
  const toleranceLon = Math.max(committedWidth * 0.02, 1e-4);
  const toleranceLat = Math.max(committedHeight * 0.02, 1e-4);
  return (
    Math.abs(committed.ne[0] - visible.ne[0]) > toleranceLon ||
    Math.abs(committed.ne[1] - visible.ne[1]) > toleranceLat ||
    Math.abs(committed.sw[0] - visible.sw[0]) > toleranceLon ||
    Math.abs(committed.sw[1] - visible.sw[1]) > toleranceLat
  );
}

export type ViewportCacheDisposition = 'fresh' | 'stale' | 'expired';

export const getViewportCacheDisposition = (
  storedAt: number,
  now: number,
  freshMs: number,
  maxStaleMs: number
): ViewportCacheDisposition => {
  const ageMs = Math.max(0, now - storedAt);
  if (ageMs <= freshMs) return 'fresh';
  if (ageMs <= maxStaleMs) return 'stale';
  return 'expired';
};

export const buildMapViewportCacheKey = (
  bbox: BboxParams,
  timeScope: EventTimeScope,
  options?: { mergeUpcomingForDatePreset?: boolean }
) =>
  [
    bbox.ne[0],
    bbox.ne[1],
    bbox.sw[0],
    bbox.sw[1],
    bbox.limit,
    timeScope,
    options?.mergeUpcomingForDatePreset ? 1 : 0,
  ].join('|');

/** PostgREST / Postgres "function does not exist" — not a timeout on an existing RPC. */
export const isMissingViewportRpc = (error: unknown) => {
  const code = String((error as { code?: string })?.code || '');
  const message = String((error as { message?: string })?.message || '').toLowerCase();
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    (message.includes('function') && message.includes('does not exist')) ||
    message.includes('could not find the function')
  );
};

export const isTransientViewportRpcFailure = (error: unknown) => {
  const code = String((error as { code?: string })?.code || '');
  const message = String((error as { message?: string })?.message || '').toLowerCase();
  return (
    code === '57014' ||
    message.includes('statement timeout') ||
    message.includes('canceling statement') ||
    message.includes('timeout') ||
    message.includes('upstream connect error') ||
    message.includes('cloudflare')
  );
};

/** Timeouts already mean the instance is busy — a retry would double the load. */
export const shouldRetryViewportFetch = (error: unknown, alreadyRetried: boolean) => {
  if (alreadyRetried) return false;
  if (isQueryTimeoutError(error) || isMissingViewportRpc(error) || isTransientViewportRpcFailure(error)) {
    return false;
  }
  return true;
};

export function createViewportTimeoutError(): Error & { code: string } {
  return Object.assign(new Error('list_map_viewport client timeout'), { code: '57014' });
}

/**
 * Run viewport RPCs one at a time. Home (300) and Map (1500) use different
 * cache keys, so the same-key inflight map cannot dedupe them — a serial gate
 * stops both from sitting on PostgREST together after login.
 */
export function createSerialAsyncGate() {
  let tail: Promise<void> = Promise.resolve();
  return function runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = tail.then(fn, fn);
    tail = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };
}

export const runExclusiveViewportRpc = createSerialAsyncGate();

/** Race against a client timeout and always clear the timer when the RPC settles first. */
export async function raceWithViewportTimeout<T>(
  promise: Promise<T>,
  timeoutMs = RPC_CLIENT_TIMEOUT_MS,
  onTimeout?: () => void,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  // The slower racer must not become an unhandled rejection after the race settles.
  void promise.then(() => undefined, () => undefined);
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          onTimeout?.();
          reject(createViewportTimeoutError());
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}
