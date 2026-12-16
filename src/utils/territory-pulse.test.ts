import test from 'node:test';
import assert from 'node:assert/strict';
import { selectPulseRows, formatTerritoryPulse, isVisiblePulseItem, TERRITORY_INTEREST_THRESHOLD } from './territory-pulse';

const now = new Date('2026-12-16T15:00:00.000Z');

test('interest below the public threshold stays hidden', () => {
  assert.equal(TERRITORY_INTEREST_THRESHOLD, 10);
  assert.equal(formatTerritoryPulse({
    kind: 'interest',
    title: 'Marché',
    city: 'Fontoy',
    occurredAt: null,
    count: 9,
    live: false,
  }, now), null);
});

test('interest at the threshold shows the aggregate without a name', () => {
  const line = formatTerritoryPulse({
    kind: 'interest',
    title: 'Marché',
    city: 'Fontoy',
    occurredAt: null,
    count: 10,
    live: false,
  }, now);
  assert.deepEqual(line, {
    headline: '10 personnes intéressées',
    detail: 'Marché',
    meta: 'Fontoy',
  });
});

test('a live outing is labeled as ongoing', () => {
  const line = formatTerritoryPulse({
    kind: 'starting_soon',
    title: 'Concert',
    city: 'Thionville',
    occurredAt: '2026-12-16T14:30:00.000Z',
    count: null,
    live: true,
  }, now);
  assert.equal(line?.headline, 'En cours');
  assert.equal(line?.detail, 'Concert');
  assert.equal(line?.meta, 'Thionville');
});

test('a multi-year outing that started before today is not ongoing', () => {
  assert.equal(formatTerritoryPulse({
    kind: 'starting_soon',
    title: 'Soirée jeux de plateau',
    city: 'Sierck-les-Bains',
    occurredAt: '2025-01-31T23:00:00.000Z',
    count: null,
    live: true,
  }, now), null);
});

test('an empty title is not a pulse line', () => {
  assert.equal(formatTerritoryPulse({
    kind: 'new_event',
    title: '   ',
    city: 'Fontoy',
    occurredAt: now.toISOString(),
    count: null,
    live: false,
  }, now), null);
});

const sample = {
  kind: 'new_event', title: 'Marché', city: 'Fontoy', occurredAt: '2026-12-16T14:35:00Z',
  count: null, live: false, eventId: 'event', postId: 'post', viewKey: 'submission:a',
} as const;

test('new event shows the town and elapsed minutes, not a future or expired publication', () => {
  assert.deepEqual(formatTerritoryPulse(sample, now), {
    headline: 'Un nouvel événement à Fontoy', detail: 'Marché', meta: 'il y a 25 min',
  });
  assert.equal(formatTerritoryPulse({ ...sample, occurredAt: '2026-12-16T15:01:00Z' }, now), null);
  assert.equal(formatTerritoryPulse({ ...sample, occurredAt: 'bad-date' }, now), null);
  assert.equal(formatTerritoryPulse({ ...sample, occurredAt: '2026-12-09T15:00:00Z' }, now)?.meta, 'il y a 7 j');
  assert.equal(formatTerritoryPulse({ ...sample, occurredAt: '2026-12-09T14:59:59Z' }, now), null);
});

test('two-hour window includes the boundary and switches to live without another response', () => {
  const start = { ...sample, kind: 'starting_soon', occurredAt: '2026-12-16T17:00:00Z' } as const;
  assert.equal(formatTerritoryPulse(start, now)?.headline, 'Début dans 120 min');
  assert.equal(formatTerritoryPulse(start, new Date(now.getTime() - 1)), null);
  assert.equal(formatTerritoryPulse(start, new Date(start.occurredAt))?.headline, 'En cours');
});

test('pulse requires the same visible post, event and album link', () => {
  const memory = { ...sample, kind: 'memory' } as const;
  assert.equal(isVisiblePulseItem(memory, [], now), false);
  assert.equal(isVisiblePulseItem(memory, [{ ...sample, postId: 'other' }], now), false);
  assert.equal(isVisiblePulseItem(memory, [{ ...sample, viewKey: 'submission:b' }], now), false);
  assert.equal(isVisiblePulseItem(memory, [sample], now), true);
  assert.equal(isVisiblePulseItem(sample, [], now), true);
});

test('pulse reserves photos for the carousel and links each outing at most once', () => {
  const items = [
    { kind: 'memory', eventId: 'album' },
    { kind: 'new_event', eventId: 'album' },
    { kind: 'new_event', eventId: 'fresh' },
    { kind: 'interest', eventId: 'fresh' },
    { kind: 'interest', eventId: 'popular' },
    { kind: 'starting_soon', eventId: 'live' },
  ] as const;
  const memories = [{ eventId: 'album' }];
  const { rows, showSocial } = selectPulseRows(items, memories, 'friends');
  assert.deepEqual(rows.map(item => item.eventId), ['fresh', 'live', 'popular']);
  assert.ok(showSocial);
  assert.equal(selectPulseRows(items, memories, 'popular').showSocial, false);
  assert.equal(selectPulseRows(items, memories, 'album').showSocial, false);
  assert.deepEqual(selectPulseRows([], []), { rows: [], showSocial: false });
});
