import type { MapBounds } from '@/types/map-events';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildMapViewportCacheKey,
  createSerialAsyncGate,
  getMapBoundsCenter,
  getMapBoundsDiameterKm,
  getViewportCacheDisposition,
  haveMapBoundsMeaningfullyChanged,
  insetMapBoundsForBottomOverlay,
  MAP_DISPLAY_WINDOW_SCALE,
  scaleMapBoundsAroundCenter,
  isMapBoundsTooLarge,
  isMissingViewportRpc,
  MAP_BBOX_TIGHTEN_DIAMETER_KM,
  raceWithViewportTimeout,
  shouldRetryViewportFetch,
  shrinkMapBoundsToMaxDiameter,
} from './map-viewport-fetch-utils';

describe('map viewport fetch helpers', () => {
  it('builds a stable cache key for identical viewport requests', () => {
    const bbox = {
      ne: [6.2, 49.4] as [number, number],
      sw: [5.9, 49.1] as [number, number],
      limit: 500,
    };

    const keyA = buildMapViewportCacheKey(bbox, 'current');
    const keyB = buildMapViewportCacheKey(bbox, 'current');
    const keyC = buildMapViewportCacheKey(bbox, 'current', { mergeUpcomingForDatePreset: true });

    assert.equal(keyA, keyB);
    assert.notEqual(keyA, keyC);
    assert.notEqual(keyA, buildMapViewportCacheKey(bbox, 'upcoming'));
  });

  it('distinguishes fresh, stale and expired viewport payloads', () => {
    assert.equal(getViewportCacheDisposition(9_980, 10_000, 50, 500), 'fresh');
    assert.equal(getViewportCacheDisposition(9_800, 10_000, 50, 500), 'stale');
    assert.equal(getViewportCacheDisposition(9_000, 10_000, 50, 500), 'expired');
  });

  it('clears the timeout timer when the underlying promise resolves first', async () => {
    const result = await raceWithViewportTimeout(Promise.resolve({ ok: true }), 50);
    assert.deepEqual(result, { ok: true });
  });

  it('rejects when the underlying promise exceeds the client timeout', async () => {
    let aborted = false;
    await assert.rejects(
      () =>
        raceWithViewportTimeout(
          new Promise((resolve) => {
            setTimeout(() => resolve('late'), 80);
          }),
          20,
          () => {
            aborted = true;
          }
        ),
      (error: Error & { code?: string }) => {
        assert.match(error.message, /client timeout/);
        assert.equal(error.code, '57014');
        return true;
      }
    );
    assert.equal(aborted, true);
  });

  it('runs exclusive tasks one after another', async () => {
    const runExclusive = createSerialAsyncGate();
    const order: number[] = [];
    const slow = runExclusive(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
      order.push(1);
      return 'a';
    });
    const fast = runExclusive(async () => {
      order.push(2);
      return 'b';
    });
    const [first, second] = await Promise.all([slow, fast]);
    assert.equal(first, 'a');
    assert.equal(second, 'b');
    assert.deepEqual(order, [1, 2]);
  });

  it('takes the geometric center of a north-up bbox', () => {
    assert.deepEqual(
      getMapBoundsCenter({
        sw: [5.0, 49.0],
        ne: [6.0, 50.0],
      }),
      { latitude: 49.5, longitude: 5.5 },
    );
  });

  it('accepts a 300 km bbox and blocks a wider viewport', () => {
    const accepted = {
      sw: [5, 49] as [number, number],
      ne: [5.5, 49 + 300 / 111] as [number, number],
    };
    const rejected = {
      sw: [5, 49] as [number, number],
      ne: [5.5, 49 + 301 / 111] as [number, number],
    };

    assert.ok(Math.abs(getMapBoundsDiameterKm(accepted) - 300) < 0.01);
    assert.equal(isMapBoundsTooLarge(accepted), false);
    assert.equal(isMapBoundsTooLarge(rejected), true);
  });

  it('leaves a bbox already under the tighten target unchanged', () => {
    const accepted = {
      sw: [5, 49] as [number, number],
      ne: [5.5, 49 + 50 / 111] as [number, number],
    };
    assert.equal(shrinkMapBoundsToMaxDiameter(accepted), accepted);
  });

  it('shrinks an oversized bbox around its center to a local diameter', () => {
    const oversized = {
      sw: [5, 49] as [number, number],
      ne: [5.5, 49 + 600 / 111] as [number, number],
    };
    const tightened = shrinkMapBoundsToMaxDiameter(oversized);

    assert.equal(isMapBoundsTooLarge(tightened), false);
    assert.ok(
      Math.abs(getMapBoundsDiameterKm(tightened) - MAP_BBOX_TIGHTEN_DIAMETER_KM) < 0.5
    );
    assert.ok(
      Math.abs(
        (oversized.ne[0] + oversized.sw[0]) / 2 - (tightened.ne[0] + tightened.sw[0]) / 2
      ) < 1e-10
    );
    assert.ok(
      Math.abs(
        (oversized.ne[1] + oversized.sw[1]) / 2 - (tightened.ne[1] + tightened.sw[1]) / 2
      ) < 1e-10
    );
  });

  it('ignores camera-settle noise but detects a real searched-area move', () => {
    const committed = {
      sw: [5.9, 49.1] as [number, number],
      ne: [6.2, 49.4] as [number, number],
    };
    assert.equal(
      haveMapBoundsMeaningfullyChanged(committed, {
        sw: [5.90001, 49.10001],
        ne: [6.20001, 49.40001],
      }),
      false
    );
    assert.equal(
      haveMapBoundsMeaningfullyChanged(committed, {
        sw: [6.0, 49.2],
        ne: [6.3, 49.5],
      }),
      true
    );
  });

  it('brings the map window 10% closer around the same center', () => {
    const bounds = {
      sw: [6, 48] as [number, number],
      ne: [8, 50] as [number, number],
    };
    const scaled = scaleMapBoundsAroundCenter(bounds, MAP_DISPLAY_WINDOW_SCALE);
    assert.equal(MAP_DISPLAY_WINDOW_SCALE, 0.9);
    assert.equal((scaled.ne[0] + scaled.sw[0]) / 2, 7);
    assert.equal((scaled.ne[1] + scaled.sw[1]) / 2, 49);
    assert.ok(Math.abs(scaled.ne[0] - scaled.sw[0] - 1.8) < 1e-10);
    assert.ok(Math.abs(scaled.ne[1] - scaled.sw[1] - 1.8) < 1e-10);
  });

  it('reserves 18 points on every edge above the sheet without changing the raw camera bounds', () => {
    const bounds = { sw: [6, 48], ne: [7, 50] } satisfies MapBounds;
    const size = { mapWidthPx: 400, mapHeightPx: 800 };
    const inset = insetMapBoundsForBottomOverlay(bounds, { ...size, overlayBottomPx: 80 });
    assert.deepEqual(inset.ne, [6.955, 49.955]);
    assert.equal(inset.sw[0], 6.045);
    assert.ok(Math.abs(inset.sw[1] - 48.245) < 1e-10);
    assert.deepEqual(bounds, { sw: [6, 48], ne: [7, 50] });
    const noSheet = insetMapBoundsForBottomOverlay(bounds, { ...size, overlayBottomPx: 0 });
    assert.deepEqual(noSheet.sw, [6.045, 48.045]);
  });

  it('keeps valid bounds before layout and in a very small map area', () => {
    const bounds = { sw: [6, 48], ne: [7, 50] } satisfies MapBounds;
    const size = { mapWidthPx: 0, mapHeightPx: 100, overlayBottomPx: 90 };
    assert.deepEqual(insetMapBoundsForBottomOverlay(bounds, size), bounds);
    const inset = insetMapBoundsForBottomOverlay(bounds, { ...size, mapWidthPx: 30 });
    assert.ok(inset.ne[0] > inset.sw[0] && inset.ne[1] > inset.sw[1]);
  });

  it('does not treat a client timeout as a missing RPC', () => {
    const timeout = Object.assign(new Error('list_map_viewport client timeout'), { code: '57014' });
    assert.equal(isMissingViewportRpc(timeout), false);
    assert.equal(shouldRetryViewportFetch(timeout, false), false);
    assert.equal(shouldRetryViewportFetch(timeout, true), false);
  });

  it('detects a missing PostgREST function without matching timeout text', () => {
    assert.equal(
      isMissingViewportRpc({ code: 'PGRST202', message: 'Could not find the function public.list_map_viewport' }),
      true
    );
    assert.equal(shouldRetryViewportFetch({ code: 'PGRST202' }, false), false);
  });

  it('retries a one-off network failure once', () => {
    assert.equal(shouldRetryViewportFetch(new Error('Network request failed'), false), true);
    assert.equal(shouldRetryViewportFetch(new Error('Network request failed'), true), false);
  });
});
