import test from 'node:test';
import assert from 'node:assert/strict';
import { homeFriendContent, parseFriendActivity } from './home-friends';
import { parseMemory } from './territory-memory';

const now = Date.parse('2026-12-17T12:00:00Z');
const id = '10000000-0000-4000-8000-000000000001';
const base = parseMemory({ kind: 'story', event_id: id, post_id: id, title: 'Sortie', body: 'Super', published_at: new Date(now).toISOString() })!;
const pool = ['a','b','c','d','e','f','g'].map(id => ({ id, title: id, starts_at: new Date(now + 60000).toISOString() }));
const like = { likes: 1, saves: 1, people: [{ name: 'Léa' }], recent: true };
const activity = parseFriendActivity({ authors: ['friend'], events: pool.map(e => ({ ...like, event_id: e.id })) });

test('one heart never doubles the count, saves never reveal names', () => {
  assert.equal(activity.hints.a.label, 'Léa aime cette sortie');
  const hint = parseFriendActivity({ events: [{...like, event_id: 'a', saves: 3}] }).hints.a;
  assert.equal(hint.label, '3 amis ont enregistré cette sortie');
  assert.deepEqual(hint.people, []);
});

test('four unique rows maximum, no featured or preview duplicates and no lost carousel', () => {
  const { rows, preview } = homeFriendContent(activity, [{...base, eventId: 'b'}], pool, ['a'], now);
  assert.deepEqual(rows.map(r => r.eventId), ['c','d','e','f']);
  assert.equal(preview[0].eventId, 'b');
});

test('friend memories precede public ones, row links to the original review', () => {
  const friend = { ...base, authorId: 'friend', eventId: 'x' };
  const review = { ...friend, eventId: 'y', kind: 'review' as const, rating: 5 };
  const { preview, rows } = homeFriendContent(activity, [base, friend, review], [], [], now);
  assert.deepEqual(preview, [friend, base]);
  assert.equal(rows[0].memory, review);
  assert.match(rows[0].label, /avis/);
});

test('no social block for guests, expired activity or distant events', () => {
  assert.deepEqual(homeFriendContent(parseFriendActivity(null), [base], pool, [], now).rows, []);
  const old = parseFriendActivity({ events: [{ ...like, event_id: 'a', recent: false }] });
  assert.equal(homeFriendContent(old, [], pool, [], now).rows.length, 0);
  assert.equal(homeFriendContent(activity, [], pool, [], now - 8 * 86400000).rows.length, 0);
});
