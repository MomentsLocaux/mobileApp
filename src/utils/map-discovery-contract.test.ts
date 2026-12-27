import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DISCOVERY_DEFAULT_RADIUS_KM } from '../constants/filters';
import type { EventDurationBucket } from '../types/filters';
import { getMapBoundsCenter, getMapBoundsDiameterKm, getRadiusCameraBounds, isMapBoundsTooLarge } from './map-viewport-fetch-utils';
import { createDefaultDiscoveryFilters, toEventFilters } from './discovery-filters';
import {
  isDiscoverySearchActive,
  resolveHomeMapRadiusTarget,
  resolveMapHandoffMode,
  shouldPublishViewportToMap,
  shouldRefetchViewportOnTabFocus,
  shouldResetCriteriaOnAreaSearch,
  shouldApplyWhenFilters,
  shouldApplyPendingHomeRecadrage,
  shouldUseMapLastVisitCamera,
  discoveryPlaceCameraKey,
  normalizeMapFocusParam,
  collectDiscoveryHandoffEventIds,
  resolveMapClientFilters,
  resolvePendingProgrammaticRefresh,
  resolveUnitCardCloseCameraAction,
} from './map-discovery-contract';

describe('map discovery contract', () => {
  it('treats search as active only when applied criteria exist', () => {
    assert.equal(isDiscoverySearchActive(true, true), true);
    assert.equal(isDiscoverySearchActive(true, false), false);
    assert.equal(isDiscoverySearchActive(false, true), false);
    assert.equal(isDiscoverySearchActive(false, false), false);
  });

  it('does not lock the map just because a Home recadrage ping exists', () => {
    assert.equal(
      resolveMapHandoffMode({ searchApplied: false, hasSearchCriteria: false }),
      'browse'
    );
    assert.equal(
      resolveMapHandoffMode({ searchApplied: true, hasSearchCriteria: true }),
      'search'
    );
  });

  it('recadres Map when Home publishes a new ping or a new search revision', () => {
    assert.equal(
      shouldApplyPendingHomeRecadrage({
        mapReady: false,
        transferId: 't1',
        appliedTransferId: null,
        searchActive: true,
        searchRevision: 1,
        focusedSearchRevision: null,
      }),
      false
    );
    assert.equal(
      shouldApplyPendingHomeRecadrage({
        mapReady: true,
        transferId: 't2',
        appliedTransferId: 't1',
        searchActive: true,
        searchRevision: 1,
        focusedSearchRevision: 1,
      }),
      true
    );
    assert.equal(
      shouldApplyPendingHomeRecadrage({
        mapReady: true,
        transferId: null,
        appliedTransferId: 't1',
        searchActive: true,
        searchRevision: 2,
        focusedSearchRevision: 1,
      }),
      true
    );
    assert.equal(
      shouldApplyPendingHomeRecadrage({
        mapReady: true,
        transferId: null,
        appliedTransferId: 't1',
        searchActive: true,
        searchRevision: 2,
        focusedSearchRevision: 2,
      }),
      false
    );
    assert.equal(
      shouldApplyPendingHomeRecadrage({
        mapReady: true,
        transferId: null,
        appliedTransferId: 't1',
        searchActive: true,
        searchRevision: 2,
        focusedSearchRevision: 2,
        placeChanged: true,
      }),
      true
    );
  });

  it('treats a blank Home focus param as absent and keys the applied place', () => {
    assert.equal(normalizeMapFocusParam(''), undefined);
    assert.equal(normalizeMapFocusParam('  '), undefined);
    assert.equal(normalizeMapFocusParam(['']), undefined);
    assert.equal(normalizeMapFocusParam('evt-1'), 'evt-1');
    assert.equal(
      discoveryPlaceCameraKey({
        center: { latitude: 49.182, longitude: -0.370 },
        radiusKm: 20,
      }),
      '49.18200:-0.37000:20'
    );
    assert.notEqual(
      discoveryPlaceCameraKey({ center: { latitude: 49.18, longitude: -0.37 }, radiusKm: 20 }),
      discoveryPlaceCameraKey({ center: null, radiusKm: 20 })
    );
  });

  it('does not refetch the viewport on tab focus once bootstrapped', () => {
    assert.equal(
      shouldRefetchViewportOnTabFocus({
        bootstrapped: true,
        hasNewTransfer: false,
        hasNewSearchRevision: false,
      }),
      false
    );
    assert.equal(
      shouldRefetchViewportOnTabFocus({
        bootstrapped: false,
        hasNewTransfer: false,
        hasNewSearchRevision: false,
      }),
      true
    );
    assert.equal(
      shouldRefetchViewportOnTabFocus({
        bootstrapped: true,
        hasNewTransfer: true,
        hasNewSearchRevision: false,
      }),
      true
    );
  });

  it('keeps markers and sheet in lockstep while frozen unless explicitly ignored', () => {
    assert.equal(
      shouldPublishViewportToMap({ frozen: true, sheetStatus: 'viewportResults' }),
      false
    );
    assert.equal(
      shouldPublishViewportToMap({ frozen: false, sheetStatus: 'singleEvent' }),
      false
    );
    assert.equal(
      shouldPublishViewportToMap({
        frozen: true,
        sheetStatus: 'viewportResults',
        ignoreFreeze: true,
      }),
      true
    );
    assert.equal(
      shouldPublishViewportToMap({ frozen: false, sheetStatus: 'viewportResults' }),
      true
    );
  });

  it('does not wipe discovery criteria when searching the visible area', () => {
    assert.equal(shouldResetCriteriaOnAreaSearch(), false);
  });

  it('does not refresh after a programmatic move unless refreshAfter is true', () => {
    assert.equal(resolvePendingProgrammaticRefresh(undefined), false);
    assert.equal(resolvePendingProgrammaticRefresh(false), false);
    assert.equal(resolvePendingProgrammaticRefresh(true), true);
  });

  it('applies date client filters in browse when a when-criterion exists', () => {
    assert.equal(shouldApplyWhenFilters(false), false);
    assert.equal(shouldApplyWhenFilters(true), true);
    assert.equal(shouldApplyWhenFilters(false, { time: 'today' }), true);
    assert.equal(
      resolveMapClientFilters({ categories: ['arts-culture'], name: 'jazz' }, false).name,
      undefined
    );
    assert.equal(
      resolveMapClientFilters({ categories: ['arts-culture'] }, false).includePast,
      true
    );
  });

  it('always keeps category filters and applies when-filters in browse without the search query', () => {
    const filters = {
      categories: ['arts-culture'],
      subcategories: ['concert'],
      time: 'today' as const,
      name: 'jazz',
      tags: ['jazz'],
      duration: ['short'] as EventDurationBucket[],
      includePast: false,
    };
    assert.deepEqual(resolveMapClientFilters(filters, false), {
      category: undefined,
      categories: ['arts-culture'],
      subcategory: undefined,
      subcategories: ['concert'],
      tags: ['jazz'],
      duration: ['short'],
      includePast: false,
      time: 'today',
      startDate: undefined,
      endDate: undefined,
      name: undefined,
    });
    assert.equal(resolveMapClientFilters(filters, true).time, 'today');
    assert.equal(resolveMapClientFilters(filters, true).name, 'jazz');
    assert.equal(resolveMapClientFilters(filters, true).includePast, false);
    assert.equal(resolveMapClientFilters({ ...filters, radiusKm: 20, centerLat: 48.8 }, false).radiusKm, undefined);
    assert.equal(resolveMapClientFilters({ ...filters, radiusKm: 20, centerLat: 48.8 }, false).centerLat, undefined);
  });

  it('uses the same default radius as Home for map recenter', () => {
    assert.equal(DISCOVERY_DEFAULT_RADIUS_KM, 20);
  });

  for (const radiusKm of [5, 20, 40, 80]) {
    it(`keeps the Home center and full ${radiusKm} km radius for the camera and request`, () => {
      const center = { latitude: 49.36, longitude: 6.16 };
      const target = resolveHomeMapRadiusTarget({
        searchActive: true, place: { center, radiusKm }, userLocation: { latitude: 48.86, longitude: 2.35 },
      });
      assert.deepEqual(target, { ...center, radiusKm });
      const bounds = getRadiusCameraBounds(target.latitude, target.longitude, target.radiusKm, true);
      assert.deepEqual(getMapBoundsCenter(bounds), center);
      assert.ok(Math.abs(getMapBoundsDiameterKm(bounds) - 2 * radiusKm) < 0.001);
      assert.equal(isMapBoundsTooLarge(bounds), false);
      const query = toEventFilters({ ...createDefaultDiscoveryFilters(), place: { center, radiusKm } });
      const applied = resolveMapClientFilters(query, true, true);
      assert.equal(applied.radiusKm, radiusKm);
      assert.equal(applied.centerLat, center.latitude);
      assert.equal(applied.centerLon, center.longitude);
      assert.equal(resolveMapClientFilters(query, true).radiusKm, undefined);
    });
  }

  it('recadres Home → Map on the same browse or search radius', () => {
    const gps = { latitude: 48.86, longitude: 2.35 };
    const filters = createDefaultDiscoveryFilters();

    assert.deepEqual(
      resolveHomeMapRadiusTarget({
        searchActive: false,
        place: filters.place,
        userLocation: gps,
      }),
      { latitude: 48.86, longitude: 2.35, radiusKm: DISCOVERY_DEFAULT_RADIUS_KM }
    );

    filters.place = {
      center: { latitude: 43.3, longitude: 5.4 },
      radiusKm: 40,
    };
    assert.deepEqual(
      resolveHomeMapRadiusTarget({
        searchActive: true,
        place: filters.place,
        userLocation: gps,
      }),
      { latitude: 43.3, longitude: 5.4, radiusKm: 40 }
    );

    assert.equal(
      resolveHomeMapRadiusTarget({
        searchActive: false,
        place: { center: null },
        userLocation: null,
      }),
      null
    );
  });

  it('keeps the landed camera after a see-on-map unit card close', () => {
    assert.equal(
      resolveUnitCardCloseCameraAction({
        openedViaFocusHandoff: true,
        restoreRequested: true,
        hasSnapshot: true,
      }),
      'keep-and-refresh',
    );
    assert.equal(
      resolveUnitCardCloseCameraAction({
        openedViaFocusHandoff: false,
        restoreRequested: true,
        hasSnapshot: true,
      }),
      'restore-snapshot',
    );
    assert.equal(
      resolveUnitCardCloseCameraAction({
        openedViaFocusHandoff: false,
        restoreRequested: false,
        hasSnapshot: true,
      }),
      'keep',
    );
  });

  it('does not restore last-visit camera when a search or Home ping is live', () => {
    assert.equal(
      shouldUseMapLastVisitCamera({ searchActive: false, hasPendingHomeTransfer: false }),
      true
    );
    assert.equal(
      shouldUseMapLastVisitCamera({ searchActive: true, hasPendingHomeTransfer: false }),
      false
    );
    assert.equal(
      shouldUseMapLastVisitCamera({ searchActive: false, hasPendingHomeTransfer: true }),
      false
    );
  });

  it('keeps Home then Map ids when handing search results across tabs', () => {
    assert.deepEqual(
      collectDiscoveryHandoffEventIds([
        ['home-1', 'home-2'],
        ['home-2', 'map-1'],
        ['snap-1'],
      ]),
      ['home-1', 'home-2', 'map-1', 'snap-1']
    );
  });
});
