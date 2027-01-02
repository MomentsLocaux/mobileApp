import { createAgendaHints, type AgendaHint } from './first-heart';
import test from 'node:test';
import assert from 'node:assert/strict';
import type { EventWithCreator } from '../types/database';
import {
  AGENDA_BUCKET_COPY,
  buildMonthGrid,
  buildPersonalAgenda,
  recentAgendaMoment,
  buildWeekDays,
  countAgendaDayActivities,
  eventOverlapsLocalDay,
  filterAgendaBucketEvents,
  filterAgendaContentEvents,
  formatActivityCount,
  groupAgendaEventsByDay,
  likedEventsInRange,
  resolveAgendaBucket,
  startOfWeekMonday,
  toLocalDateKey,
  visibleAgendaBuckets,
} from './agenda';

const event = (id: string, startsAt: string, endsAt: string): EventWithCreator =>
  ({
    id,
    starts_at: startsAt,
    ends_at: endsAt,
    operating_hours: null,
  }) as EventWithCreator;

const tuesday = new Date(2026, 8, 22, 12, 0, 0);
const now = new Date('2026-09-22T09:00:00.000Z');

test('month grid covers every day of the month and liked events in a range', () => {
  const grid = buildMonthGrid(new Date(2026, 8, 15));
  assert.equal(grid.length, 42);
  assert.equal(toLocalDateKey(grid[0]), '2026-08-31');
  assert.ok(grid.some((day) => toLocalDateKey(day) === '2026-09-30'));
  const concert = event('c1', '2026-09-22T17:30:00.000+02:00', '2026-09-24T19:00:00.000+02:00');
  const later = event('c2', '2026-09-28T17:30:00.000+02:00', '2026-09-28T19:00:00.000+02:00');
  const found = likedEventsInRange([later, concert], new Date(2026, 8, 22), new Date(2026, 8, 24));
  assert.deepEqual(found.map((item) => item.id), ['c1']);
});

test('week starts on Monday even when the anchor is Tuesday', () => {
  const monday = startOfWeekMonday(tuesday);
  assert.equal(toLocalDateKey(monday), '2026-09-21');
  assert.deepEqual(
    buildWeekDays(tuesday).map((day) => toLocalDateKey(day)),
    ['2026-09-21', '2026-09-22', '2026-09-23', '2026-09-24', '2026-09-25', '2026-09-26', '2026-09-27'],
  );
});

test('an event overlaps only the local days it actually covers', () => {
  const concert = event('c1', '2026-09-22T17:30:00.000+02:00', '2026-09-22T19:00:00.000+02:00');
  assert.equal(eventOverlapsLocalDay(concert, tuesday), true);
  assert.equal(eventOverlapsLocalDay(concert, new Date(2026, 8, 21)), false);
});

test('hearts go to interested, then past once the event has ended', () => {
  const live = event('live', '2026-09-22T10:00:00.000Z', '2026-09-22T20:00:00.000Z');
  const past = event('past', '2026-09-20T10:00:00.000Z', '2026-09-20T12:00:00.000Z');
  const sets = { interestedIds: ['live', 'past'], participatingIds: [], organizingIds: [] };
  assert.equal(resolveAgendaBucket(live, sets, now), 'interested');
  assert.equal(resolveAgendaBucket(past, sets, now), 'past');
});

test('check-in and create buckets stay hidden when flags are off', () => {
  assert.deepEqual(visibleAgendaBuckets({ checkin: false, eventCreate: false }), [
    'interested',
    'past',
  ]);
  assert.deepEqual(visibleAgendaBuckets({ checkin: true, eventCreate: true }), [
    'interested',
    'participating',
    'organizing',
    'past',
  ]);
});

test('day counter ignores past events and hidden buckets', () => {
  const heart = event('heart', '2026-09-22T10:00:00.000Z', '2026-09-22T18:00:00.000Z');
  const checkin = event('in', '2026-09-22T11:00:00.000Z', '2026-09-22T16:00:00.000Z');
  const past = event('past', '2026-09-21T10:00:00.000Z', '2026-09-21T11:00:00.000Z');
  const sets = {
    interestedIds: ['heart', 'past'],
    participatingIds: ['in'],
    organizingIds: [],
  };
  assert.equal(
    countAgendaDayActivities([heart, checkin, past], tuesday, sets, { checkin: false, eventCreate: false }, now),
    1,
  );
  assert.equal(
    countAgendaDayActivities([heart, checkin, past], tuesday, sets, { checkin: true, eventCreate: false }, now),
    2,
  );
});

test('selected-day filter applies to active buckets but not to past', () => {
  const todayHeart = event('today', '2026-09-22T10:00:00.000Z', '2026-09-22T18:00:00.000Z');
  const laterHeart = event('later', '2026-09-26T10:00:00.000Z', '2026-09-26T12:00:00.000Z');
  const pastHeart = event('past', '2026-09-10T10:00:00.000Z', '2026-09-10T12:00:00.000Z');
  const sets = {
    interestedIds: ['today', 'later', 'past'],
    participatingIds: [],
    organizingIds: [],
  };
  assert.deepEqual(
    filterAgendaBucketEvents([todayHeart, laterHeart, pastHeart], 'interested', sets, {
      day: tuesday,
      now,
    }).map((item) => item.id),
    ['today'],
  );
  assert.deepEqual(
    filterAgendaBucketEvents([todayHeart, laterHeart, pastHeart], 'past', sets, {
      day: tuesday,
      now,
    }).map((item) => item.id),
    ['past'],
  );
});

test('lists group by calendar day with a french heading', () => {
  const first = event('a', '2026-09-22T10:00:00.000+02:00', '2026-09-22T12:00:00.000+02:00');
  const second = event('b', '2026-09-26T17:30:00.000+02:00', '2026-09-26T19:00:00.000+02:00');
  const groups = groupAgendaEventsByDay([second, first]);
  assert.equal(groups.length, 2);
  assert.equal(groups[0]?.key, '2026-09-22');
  assert.match(groups[0]?.label || '', /22/);
  assert.equal(formatActivityCount(0), '0 activités');
  assert.equal(AGENDA_BUCKET_COPY.interested.title.includes('intéressé'), true);
});


test('agenda refinement intersects categories, subcategories and duration while preserving past events', () => {
  const past = { ...event('past', '2020-01-01T10:00:00Z', '2020-01-02T18:00:00Z'), category: 'arts', subcategory: 'expo', duration_bucket: 'exceptional' as const };
  const long = { ...event('long', '2026-09-01T10:00:00Z', '2026-09-30T18:00:00Z'), category: 'arts', subcategory: 'expo', duration_bucket: 'long' as const };
  const otherSub = { ...past, id: 'theatre', subcategory: 'theatre' };
  const otherCategory = { ...past, id: 'sport', category: 'sport' };
  const events = [past, long, otherSub, otherCategory];
  assert.deepEqual(filterAgendaContentEvents(events, {}).map(item => item.id), events.map(item => item.id));
  const refined = filterAgendaContentEvents(events, { categories: ['arts'], subcategories: ['expo'], duration: ['exceptional'] });
  assert.deepEqual(refined.map(item => item.id), ['past']);
  const membership = { interestedIds: events.map(item => item.id), participatingIds: [], organizingIds: [] };
  assert.deepEqual(filterAgendaBucketEvents(refined, 'past', membership, { now, day: null }).map(item => item.id), ['past']);
  assert.deepEqual(filterAgendaContentEvents(events, { categories: ['missing'] }), []);
  assert.equal(events.length, 4, 'filtering does not remove heart membership or mutate loaded events');
});

test('agenda refinement keeps calendar counts and date-range list on the same subset', () => {
  const short = { ...event('short', '2026-09-22T10:00:00Z', '2026-09-22T18:00:00Z'), category: 'arts', duration_bucket: 'exceptional' as const };
  const long = { ...event('long', '2026-09-01T10:00:00Z', '2026-09-30T18:00:00Z'), category: 'arts', duration_bucket: 'long' as const };
  const filtered = filterAgendaContentEvents([short, long], { duration: ['exceptional'] });
  const membership = { interestedIds: ['short', 'long'], participatingIds: [], organizingIds: [] };
  assert.equal(countAgendaDayActivities(filtered, tuesday, membership, { checkin: false, eventCreate: false }, now), 1);
  assert.deepEqual(likedEventsInRange(filtered, tuesday, tuesday).map(item => item.id), ['short']);
  assert.deepEqual(filterAgendaBucketEvents(filtered, 'interested', membership, { now, day: tuesday }).map(item => item.id), ['short']);
});

test('personal agenda orders all dates and never infers attendance from a heart', () => {
  const moment = (id: string, start: string, end = start): EventWithCreator => ({
    ...event(id, start, end), status: 'published', visibility: 'public',
  });
  const upcoming = moment('next', '2026-12-01T09:00:00Z');
  const live = moment('live', '2026-09-22T08:00:00Z', '2026-09-22T12:00:00Z');
  const past = moment('past', '2026-08-03T08:00:00Z');
  const cancelled = { ...upcoming, id: 'cancel', cancelled_at: now.toISOString() };
  const rows = buildPersonalAgenda([
    moment('later', '2027-01-03T09:00:00Z'), past, upcoming, cancelled, past,
    { ...upcoming, id: 'draft', status: 'draft' }, { ...past, id: 'private', visibility: 'prive' },
    live, moment('older', '2025-01-01T10:00:00Z'), moment('invalid', 'bad'),
  ], new Set(['older', 'next', 'cancel']), now);
  assert.equal(rows.next?.id, 'next');
  assert.deepEqual(rows.planned.map(row => row.id), ['live', 'next', 'later']);
  assert.deepEqual(rows.past.map(row => row.id), ['past', 'older']);
  assert.deepEqual(rows.lived.map(row => row.id), ['older']);
  assert.deepEqual(rows.cancelled.map(row => row.id), ['cancel']);
  assert.deepEqual(rows.albums.map(row => row.id), ['live', 'next', 'later', 'past', 'older']);
});

test('agenda keeps an event without a stated end until the end of its local day', () => {
  const item: EventWithCreator = { ...event('a', '2026-09-22T10:00:00', ''), status: 'published', visibility: 'public' };
  const ids = new Set(['a']);
  const today = buildPersonalAgenda([item], ids, new Date(2026, 8, 22, 16));
  assert.equal(today.next, null);
  assert.equal(today.planned.length, 1);
  assert.equal(today.lived.length, 0);
  assert.equal(buildPersonalAgenda([item], ids, new Date(2026, 8, 23)).lived.length, 1);
});

test('the reminder only uses the most recently finished visible outing within 48 hours', () => {
  const earlier = { ...event('a', '2026-09-20T08:00:00Z', '2026-09-21T13:00:00Z'), status: 'published', visibility: 'public' } as EventWithCreator;
  const recent = { ...earlier, id: 'b', ends_at: '2026-09-22T08:00:00Z' };
  const skipped: EventWithCreator[] = [
    { ...recent, id: 'cancelled', cancelled_at: now.toISOString() },
    { ...recent, id: 'private', visibility: 'prive' },
    { ...recent, id: 'live', ends_at: '2026-09-23T09:00:00Z' },
    { ...earlier, id: 'old', ends_at: '2026-09-20T09:00:00Z' },
  ];
  assert.equal(recentAgendaMoment(skipped, now, new Set()), null);
  assert.equal(recentAgendaMoment([...skipped, earlier, recent], now, new Set())?.id, 'b');
  assert.equal(recentAgendaMoment([recent, earlier], now, new Set(['b']))?.id, 'a');
});

test('First heart deduplicates concurrent actions, saves only on display and respects prior accounts', async () => {
  let account = 'a';
  const saved = new Set(['agenda-hint-v1-old']);
  const hints = createAgendaHints({
    current: () => account,
    read: async key => saved.has(key) ? '1' : null,
    save: async key => { saved.add(key); },
  });
  const messages: AgendaHint[] = [];
  const tap = () => hints.offerAgenda(account, 'event', '2027-01-03T12:00:00');
  await tap();
  hints.registerAgendaHint(message => { if (message) messages.push(message); });
  await Promise.all([tap(), tap()]);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].day, '2027-01-03');
  assert.equal(saved.size, 1);
  hints.acknowledgeHint(messages[0]);
  assert.ok(saved.has('agenda-hint-v1-a'));
  await tap();
  account = 'old';
  await tap();
  assert.equal(messages.length, 1);
  account = 'b';
  await tap();
  assert.equal(messages[1].user, 'b');
});

test('First heart ignores logout, removal and a presentation dismissed before display', async () => {
  let account = 'a';
  const hints = createAgendaHints({
    current: () => account, read: async () => null, save: async () => assert.fail(),
  });
  const tap = () => hints.offerAgenda('a', 'event', '2027-01-03T12:00:00');
  const log: string[] = [];
  hints.registerAgendaHint(() => log.push('root'));
  const pending = tap();
  account = 'b';
  await pending;
  account = 'a';
  const removed = tap();
  hints.cancelAgendaHint('a', 'event');
  await removed;
  assert.equal(log.length, 0);
  const close = hints.registerAgendaHint(() => log.push('story'));
  await tap();
  close();
  await tap();
  assert.deepEqual(log, ['story', 'root']);
});
