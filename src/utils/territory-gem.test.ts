import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveTerritoryGem, scoreTerritoryGem } from './territory-gem';

test('a rare nearby gem outranks a saved outing at the edge of the radius', () => {
  const surprise = scoreTerritoryGem({
    hasCategory: true,
    categorySeenInLastGems: false,
    insolite: true,
    publishedWithin7Days: true,
    distanceRatio: 0.1,
    saved: false,
  });
  const known = scoreTerritoryGem({
    hasCategory: true,
    categorySeenInLastGems: true,
    insolite: false,
    publishedWithin7Days: false,
    distanceRatio: 1,
    saved: true,
  });
  assert.ok(surprise > known);
  assert.equal(surprise, 40 + 25 + 20 - 4);
  assert.equal(known, -40 - 30);
});

test('the same cell keeps its gem, then replaces it once', () => {
  assert.deepEqual(resolveTerritoryGem(null, ['a', 'b']), { action: 'assign', eventId: 'a' });
  assert.deepEqual(
    resolveTerritoryGem({ eventId: 'a', replaced: false }, ['b', 'a']),
    { action: 'keep', eventId: 'a' },
  );
  assert.deepEqual(
    resolveTerritoryGem({ eventId: 'a', replaced: false }, ['b']),
    { action: 'replace', eventId: 'b' },
  );
  assert.deepEqual(
    resolveTerritoryGem({ eventId: 'b', replaced: true }, ['c']),
    { action: 'hide', eventId: null },
  );
  assert.deepEqual(resolveTerritoryGem(null, []), { action: 'hide', eventId: null });
});
