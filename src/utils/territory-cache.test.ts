import test from 'node:test';
import assert from 'node:assert/strict';
import { TERRITORY_CACHE_TTL, isCacheFresh } from './territory-cache';

test('a cache entry stays fresh inside its window', () => {
  assert.equal(isCacheFresh(1_000, 1_000 + TERRITORY_CACHE_TTL.pulseMs - 1, TERRITORY_CACHE_TTL.pulseMs), true);
});

test('a cache entry is stale at the end of its window', () => {
  assert.equal(isCacheFresh(1_000, 1_000 + TERRITORY_CACHE_TTL.poolMs, TERRITORY_CACHE_TTL.poolMs), false);
});

test('an empty timestamp is never fresh', () => {
  assert.equal(isCacheFresh(0, 10_000, TERRITORY_CACHE_TTL.overviewMs), false);
});
