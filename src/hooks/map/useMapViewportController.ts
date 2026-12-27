import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { MapWrapperHandle } from '@/components/map';
import { useMapResultsUIStore } from '@/store';
import { MAP_CAMERA_ANIMATION_MS, SHEET_LAYOUT_TIMING } from '@/utils/map-sheet-layout';
import { traceMapSheetPerf } from '@/utils/map-sheet-perf-trace';
import { MAP_FIT_PADDING, MAP_FOCUS_PADDING_BOTTOM } from '@/constants/map-screen';
import type { EventWithCreator } from '@/types/database';
import type { MapBounds } from '@/types/map-events';
import type { useMapProgrammaticMove } from './useMapProgrammaticMove';
import type { ViewportFetchOptions } from './useViewportEventsFetch';
import {
  haveMapBoundsMeaningfullyChanged,
  isMapBoundsTooLarge,
  getRadiusCameraBounds,
} from '@/utils/map-viewport-fetch-utils';
import { resolveProgrammaticBoundsAction } from '@/utils/map-viewport-request';

type ProgrammaticMove = ReturnType<typeof useMapProgrammaticMove>;

type Params = {
  mapRef: RefObject<MapWrapperHandle | null>;
  isSheetDraggingRef: RefObject<boolean>;
  viewportFrozenRef: RefObject<boolean>;
  frozenViewportBoundsRef: RefObject<MapBounds | null>;
  programmatic: ProgrammaticMove;
  queueViewportFetch: (bounds: MapBounds, options?: ViewportFetchOptions) => void;
  clearFrozenViewport: () => void;
  freezeViewportResults: () => void;
  zoomRef: RefObject<number>;
  onUnlockViewport?: () => void;
  searchActive: boolean;
  onPendingSearchAreaChange?: (bounds: MapBounds | null) => void;
};

export function useMapViewportController({
  mapRef,
  isSheetDraggingRef,
  viewportFrozenRef,
  frozenViewportBoundsRef,
  programmatic,
  queueViewportFetch,
  clearFrozenViewport,
  freezeViewportResults,
  zoomRef,
  onUnlockViewport,
  searchActive,
  onPendingSearchAreaChange,
}: Params) {
  const initialViewportLoadInFlightRef = useRef(false);
  /** True after the first real viewport fetch was queued — avoids focus+ready+recenter triple load. */
  const viewportBootstrappedRef = useRef(false);
  const bootstrapLoadingGuardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchActiveRef = useRef(searchActive);
  const onPendingSearchAreaChangeRef = useRef(onPendingSearchAreaChange);
  searchActiveRef.current = searchActive;
  onPendingSearchAreaChangeRef.current = onPendingSearchAreaChange;
  const {
    isProgrammaticMoveRef,
    pendingProgrammaticRefreshRef,
    isBoundsRecalcSuppressed,
    clearProgrammaticMoveState,
    withProgrammaticMove,
  } = programmatic;

  const clearBootstrapLoadingGuardTimer = useCallback(() => {
    if (bootstrapLoadingGuardTimerRef.current) {
      clearTimeout(bootstrapLoadingGuardTimerRef.current);
      bootstrapLoadingGuardTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearBootstrapLoadingGuardTimer(), [clearBootstrapLoadingGuardTimer]);

  const markViewportBootstrapped = useCallback(() => {
    viewportBootstrappedRef.current = true;
  }, []);

  const handleUserMapGestureStart = useCallback(() => {
    clearProgrammaticMoveState();
    programmatic.suppressBoundsRecalcUntilRef.current = 0;
  }, [clearProgrammaticMoveState, programmatic.suppressBoundsRecalcUntilRef]);

  const unlockViewportFromUserPan = useCallback(
    (bounds: MapBounds) => {
      viewportFrozenRef.current = false;
      clearFrozenViewport();
      onUnlockViewport?.();
      frozenViewportBoundsRef.current = bounds;
      queueViewportFetch(bounds, { immediate: true, force: true });
    },
    [clearFrozenViewport, frozenViewportBoundsRef, onUnlockViewport, queueViewportFetch, viewportFrozenRef]
  );

  const handleBoundsChange = useCallback(
    (
      bounds: MapBounds,
      meta?: { isUserInteraction?: boolean }
    ) => {
      const isUserInteraction = meta?.isUserInteraction === true;

      if (
        !isUserInteraction &&
        !viewportBootstrappedRef.current &&
        isMapBoundsTooLarge(bounds)
      ) {
        return;
      }

      if (isUserInteraction) {
        clearProgrammaticMoveState();
        programmatic.suppressBoundsRecalcUntilRef.current = 0;
        if (searchActiveRef.current) {
          const changed = haveMapBoundsMeaningfullyChanged(
            frozenViewportBoundsRef.current,
            bounds
          );
          onPendingSearchAreaChangeRef.current?.(changed ? bounds : null);
          return;
        }
        if (viewportFrozenRef.current) {
          unlockViewportFromUserPan(bounds);
          markViewportBootstrapped();
          return;
        }
        frozenViewportBoundsRef.current = bounds;
        markViewportBootstrapped();
        queueViewportFetch(bounds, { immediate: true, force: true });
        return;
      }

      if (isProgrammaticMoveRef.current) {
        const action = resolveProgrammaticBoundsAction({
          recalcSuppressed: isBoundsRecalcSuppressed(),
          boundsTooLarge: isMapBoundsTooLarge(bounds),
          refreshAfter: pendingProgrammaticRefreshRef.current,
        });
        if (action === 'wait') return;
        isProgrammaticMoveRef.current = false;
        mapRef.current?.clearBoundsCache?.();
        if (action === 'fetch') {
          pendingProgrammaticRefreshRef.current = false;
          markViewportBootstrapped();
          queueViewportFetch(bounds, { immediate: true, force: true });
        } else {
          pendingProgrammaticRefreshRef.current = false;
        }
        return;
      }

      if (viewportFrozenRef.current) return;
      if (isSheetDraggingRef.current || isBoundsRecalcSuppressed()) return;

      frozenViewportBoundsRef.current = bounds;
      markViewportBootstrapped();
      queueViewportFetch(bounds);
    },
    [
      clearProgrammaticMoveState,
      frozenViewportBoundsRef,
      isBoundsRecalcSuppressed,
      isProgrammaticMoveRef,
      isSheetDraggingRef,
      mapRef,
      markViewportBootstrapped,
      pendingProgrammaticRefreshRef,
      programmatic.suppressBoundsRecalcUntilRef,
      queueViewportFetch,
      unlockViewportFromUserPan,
      viewportFrozenRef,
    ]
  );

  const ensureInitialViewportLoad = useCallback(async () => {
    traceMapSheetPerf('ensureInitialViewportLoad');
    if (viewportBootstrappedRef.current) return;
    if (initialViewportLoadInFlightRef.current) return;
    initialViewportLoadInFlightRef.current = true;
    const hasSnapshotResults = useMapResultsUIStore.getState().sheetEvents.length > 0;
    if (!hasSnapshotResults) {
      useMapResultsUIStore.getState().setStatus('loading');
    }

    try {
      for (let attempt = 0; attempt < 16; attempt += 1) {
        if (viewportBootstrappedRef.current) return;
        await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 500 : 350));
        if (viewportBootstrappedRef.current) return;
        isProgrammaticMoveRef.current = false;
        mapRef.current?.clearBoundsCache?.();
        const bounds = await mapRef.current?.getVisibleBounds?.();
        if (!bounds) continue;
        if (isMapBoundsTooLarge(bounds)) continue;
        markViewportBootstrapped();
        queueViewportFetch(bounds, {
          immediate: true,
          force: true,
          silent: hasSnapshotResults,
        });
        return;
      }
      useMapResultsUIStore.getState().setStatus('browsing');
      useMapResultsUIStore
        .getState()
        .setViewportFetchError('Impossible de lire la zone visible de la carte.');
    } finally {
      initialViewportLoadInFlightRef.current = false;
      // Another path marked bootstrapped while we waited — don't leave loading forever
      // if that path never finished publishing results.
      if (
        viewportBootstrappedRef.current &&
        useMapResultsUIStore.getState().sheetStatus === 'loading'
      ) {
        // Give the in-flight force fetch a moment; clear only if still stuck shortly after.
        clearBootstrapLoadingGuardTimer();
        bootstrapLoadingGuardTimerRef.current = setTimeout(() => {
          bootstrapLoadingGuardTimerRef.current = null;
          if (useMapResultsUIStore.getState().sheetStatus === 'loading') {
            useMapResultsUIStore.getState().setStatus('browsing');
            // Don't leave a stale banner if markers/list already recovered via another path.
            if (useMapResultsUIStore.getState().sheetEvents.length > 0) {
              useMapResultsUIStore.getState().setViewportFetchError(null);
            }
          }
        }, 4000);
      }
    }
  }, [clearBootstrapLoadingGuardTimer, isProgrammaticMoveRef, mapRef, markViewportBootstrapped, queueViewportFetch]);

  const refreshBounds = useCallback(async (options?: Pick<ViewportFetchOptions, 'metaFilter'>) => {
    traceMapSheetPerf('refreshBounds');
    const bounds = await mapRef.current?.getVisibleBounds?.();
    if (!bounds) return;

    viewportFrozenRef.current = false;
    clearFrozenViewport();
    isProgrammaticMoveRef.current = false;
    mapRef.current?.clearBoundsCache?.();
    frozenViewportBoundsRef.current = bounds;
    markViewportBootstrapped();
    queueViewportFetch(bounds, { immediate: true, force: true, metaFilter: options?.metaFilter });
  }, [clearFrozenViewport, frozenViewportBoundsRef, isProgrammaticMoveRef, mapRef, markViewportBootstrapped, queueViewportFetch, viewportFrozenRef]);

  const refitMapToFrozenViewport = useCallback(
    (
      animationDuration = MAP_CAMERA_ANIMATION_MS,
      options?: { paddingBottom?: number }
    ) => {
      const bounds = frozenViewportBoundsRef.current;
      if (!bounds) return;
      const paddingBottom =
        typeof options?.paddingBottom === 'number'
          ? Math.max(MAP_FIT_PADDING, Math.round(options.paddingBottom))
          : MAP_FIT_PADDING;
      const padding =
        paddingBottom === MAP_FIT_PADDING
          ? MAP_FIT_PADDING
          : [MAP_FIT_PADDING, MAP_FIT_PADDING, paddingBottom, MAP_FIT_PADDING];

      withProgrammaticMove(
        () => {
          mapRef.current?.fitToBounds(bounds, padding, animationDuration);
        },
        { refreshAfter: false, durationMs: animationDuration }
      );
    },
    [frozenViewportBoundsRef, mapRef, withProgrammaticMove]
  );

  const syncMapToFrozenViewport = useCallback((options?: {
    paddingBottom?: number;
    animationDuration?: number;
  }) => {
    traceMapSheetPerf('syncMapToFrozenViewport');
    if (!frozenViewportBoundsRef.current) return;
    refitMapToFrozenViewport(options?.animationDuration ?? SHEET_LAYOUT_TIMING.duration, options);
  }, [frozenViewportBoundsRef, refitMapToFrozenViewport]);

  const lockViewportForSheet = useCallback(async () => {
    viewportFrozenRef.current = true;
    freezeViewportResults();

    if (!frozenViewportBoundsRef.current) {
      const bounds = mapRef.current?.getCachedRawVisibleBounds?.() ?? null;
      if (bounds) {
        frozenViewportBoundsRef.current = bounds;
      }
    }
  }, [freezeViewportResults, frozenViewportBoundsRef, mapRef, viewportFrozenRef]);

  const unlockViewportForSheet = useCallback(() => {
    viewportFrozenRef.current = false;
    clearFrozenViewport();
  }, [clearFrozenViewport, viewportFrozenRef]);

  const fitToRadius = useCallback(
    (
      latitude: number,
      longitude: number,
      radiusKm: number,
      options?: { refreshAfter?: boolean; paddingBottom?: number; exactRadius?: boolean }
    ) => {
      const exact = options?.exactRadius === true;
      const bounds = getRadiusCameraBounds(latitude, longitude, radiusKm, exact);
      const sidePadding = exact ? 0 : MAP_FIT_PADDING;
      const coords = [
        { latitude: bounds.sw[1], longitude: bounds.sw[0] },
        { latitude: bounds.ne[1], longitude: bounds.ne[0] },
      ];
      const padding =
        typeof options?.paddingBottom === 'number'
          ? [
              MAP_FIT_PADDING,
              sidePadding,
              Math.max(MAP_FIT_PADDING, Math.round(options.paddingBottom)),
              sidePadding,
            ]
          : sidePadding;
      // The previous tab's camera must not animate through the old search on re-entry.
      const durationMs = exact ? 0 : MAP_CAMERA_ANIMATION_MS;
      withProgrammaticMove(
        () => mapRef.current?.fitToCoordinates(coords, padding, durationMs),
        {
          refreshAfter: !exact && options?.refreshAfter === true,
          durationMs,
        }
      );
      // A portrait viewport can exceed the server limit at 80 km. Fetch the
      // requested box once, independently of screen shape and camera callbacks.
      if (exact && options?.refreshAfter) {
        queueViewportFetch(bounds, { immediate: true, force: true });
      }
      return bounds;
    },
    [mapRef, queueViewportFetch, withProgrammaticMove]
  );

  const fitToBounds = useCallback(
    (
      bounds: MapBounds,
      options?: {
        refreshAfter?: boolean;
        animationDuration?: number;
        paddingBottom?: number;
      }
    ) => {
      const animationDuration = options?.animationDuration ?? MAP_CAMERA_ANIMATION_MS;
      const paddingBottom = options?.paddingBottom;
      const padding =
        typeof paddingBottom === 'number'
          ? [
              MAP_FIT_PADDING,
              MAP_FIT_PADDING,
              Math.max(MAP_FIT_PADDING, Math.round(paddingBottom)),
              MAP_FIT_PADDING,
            ]
          : MAP_FIT_PADDING;
      withProgrammaticMove(
        () => mapRef.current?.fitToBounds(bounds, padding, animationDuration),
        {
          refreshAfter: options?.refreshAfter === true,
          durationMs: animationDuration,
        }
      );
    },
    [mapRef, withProgrammaticMove]
  );

  const focusOnEvent = useCallback(
    (
      event: EventWithCreator,
      options?: { bumpZoom?: boolean; paddingBottom?: number },
    ) => {
      if (typeof event.longitude !== 'number' || typeof event.latitude !== 'number') return;

      const targetZoom =
        options?.bumpZoom === false ? zoomRef.current : Math.max(zoomRef.current, 14);

      withProgrammaticMove(
        () => {
          mapRef.current?.focusOnCoordinate({
            longitude: event.longitude,
            latitude: event.latitude,
            zoom: targetZoom,
            paddingBottom:
              options?.paddingBottom ?? MAP_FOCUS_PADDING_BOTTOM,
          });
        },
        { refreshAfter: false }
      );
    },
    [mapRef, withProgrammaticMove, zoomRef]
  );

  return {
    ...programmatic,
    handleUserMapGestureStart,
    handleBoundsChange,
    ensureInitialViewportLoad,
    refreshBounds,
    refitMapToFrozenViewport,
    syncMapToFrozenViewport,
    lockViewportForSheet,
    unlockViewportForSheet,
    fitToRadius,
    fitToBounds,
    focusOnEvent,
    unlockViewportFromUserPan,
    viewportBootstrappedRef,
  };
}
