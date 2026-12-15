import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatEventAlbumCountdown,
  getEventAlbumLifecycleConfig,
  resolveEventAlbumLifecycle,
} from './event-album-lifecycle';

const now = new Date('2026-12-01T10:00:00.000Z');

test('resolves explicit lifecycle overrides without confusing moderation status', () => {
  assert.equal(resolveEventAlbumLifecycle({ lifecycle_status: 'cancelled' }, now), 'cancelled');
  assert.equal(resolveEventAlbumLifecycle({ lifecycle_status: 'postponed' }, now), 'postponed');
  assert.equal(
    resolveEventAlbumLifecycle(
      { starts_at: '2026-12-02T10:00:00.000Z', lifecycle_status: 'published' },
      now,
    ),
    'upcoming',
  );
});

test('resolves explicit event bounds', () => {
  assert.equal(
    resolveEventAlbumLifecycle(
      { starts_at: '2026-12-02T10:00:00.000Z', ends_at: '2026-12-02T18:00:00.000Z' },
      now,
    ),
    'upcoming',
  );
  assert.equal(
    resolveEventAlbumLifecycle(
      { starts_at: '2026-12-01T09:00:00.000Z', ends_at: '2026-12-01T18:00:00.000Z' },
      now,
    ),
    'ongoing',
  );
  assert.equal(
    resolveEventAlbumLifecycle(
      { starts_at: '2026-11-30T09:00:00.000Z', ends_at: '2026-11-30T18:00:00.000Z' },
      now,
    ),
    'completed',
  );
});

test('does not invent completion when the end is missing', () => {
  assert.equal(
    resolveEventAlbumLifecycle({ starts_at: '2026-11-30T09:00:00.000Z', ends_at: null }, now),
    'unknown',
  );
});

test('lifecycle config changes composition and capabilities, not only copy', () => {
  const upcoming = getEventAlbumLifecycleConfig('upcoming');
  const ongoing = getEventAlbumLifecycleConfig('ongoing');
  const completed = getEventAlbumLifecycleConfig('completed');

  assert.deepEqual(upcoming.contentOrder.slice(0, 2), ['official', 'organizer_updates']);
  assert.deepEqual(ongoing.contentOrder.slice(0, 2), ['community_recent', 'official']);
  assert.equal(completed.contentOrder[0], 'highlights');
  assert.equal(upcoming.ratingsEnabled, false);
  assert.equal(completed.ratingsEnabled, true);
  assert.equal(ongoing.showLiveIndicator, true);
});

test('formats a contextual upcoming countdown', () => {
  assert.equal(formatEventAlbumCountdown({ starts_at: '2026-12-01T18:00:00.000Z' }, now), 'Aujourd’hui');
  assert.equal(formatEventAlbumCountdown({ starts_at: '2026-12-02T18:00:00.000Z' }, now), 'Demain');
  assert.equal(formatEventAlbumCountdown({ starts_at: '2026-12-08T18:00:00.000Z' }, now), 'J−7');
});
