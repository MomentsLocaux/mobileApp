import { test } from 'node:test';
import assert from 'node:assert/strict';
import { digestDeck, resolveDigest, type DigestEntry } from './notification-digest';

function entries(size: number, zone: DigestEntry['zone'] = 'home'): DigestEntry[] {
  return Array.from({ length: size }, (_, i) => ({
    id: zone + i, bucket: zone === 'travel' ? 'today' : 'new', zone,
  }));
}
for (const size of [0, 1, 20, 54]) {
  test('digest retains the complete list and caps each review at 20 for ' + size + ' events', () => {
    const ranked = entries(size);
    const all = resolveDigest(ranked, ranked.slice().reverse());
    assert.deepEqual(all.map((row) => row.event), ranked);
    assert.deepEqual(digestDeck(all), ranked.slice(0, 20));
  });
}
test('missing events and duplicates do not consume slots in either territory', () => {
  const home = entries(30);
  const travel = entries(21, 'travel');
  const results = resolveDigest([...home, home[2], ...travel], [...travel, ...home.slice(1)]);
  assert.equal(results.length, 50);
  assert.deepEqual(digestDeck(results.filter((row) => row.zone === 'travel')), travel.slice(0, 20));
  assert.deepEqual(digestDeck(results.filter((row) => row.zone === 'home')), home.slice(1, 21));
});

test('a cancellation cannot occupy an available digest slot', () => {
  const items = entries(21);
  const rows = resolveDigest(items, items.map((item, index) => ({ ...item, cancelled_at: index ? null : '2026-01-01' })));
  assert.deepEqual(digestDeck(rows).map(row => row.id), items.slice(1).map(row => row.id));
});
