import test from 'node:test';
import assert from 'node:assert/strict';
import { rotatePreview, memoryPreview, mergeMemoryPage, parseMemory } from './territory-memory';

const post = '10000000-0000-4000-8000-000000000001';
const row = { post_id: post, event_id: post, published_at: '2026-12-17T10:00:00Z', title: 'Concert', body: 'Belle soirée' };
const photo = { ...row, view_key: 'submission:' + post, image_url: 'https://example.org/a.jpg' };

test('legacy photos stay readable, invalid media and unknown kinds are rejected', () => {
  assert.equal(parseMemory(photo)?.legacy, true);
  assert.equal(parseMemory({ ...photo, kind: 'photo', image_url: '' }), null);
  assert.equal(parseMemory({ ...photo, kind: 'other' }), null);
});

test('stories and reviews target their own thread without a photo', () => {
  assert.equal(parseMemory({ ...row, kind: 'story' })?.viewKey, 'comment:' + post);
  assert.equal(parseMemory({ ...row, kind: 'story', body: '  ' }), null);
  assert.equal(parseMemory({ ...row, kind: 'review', rating: 4 })?.rating, 4);
  assert.equal(parseMemory({ ...row, kind: 'review', rating: 7 }), null);
  const starsOnly = parseMemory({ ...row, kind: 'review', rating: 5, body: null });
  assert.equal(starsOnly?.rating, 5);
  assert.equal(starsOnly?.body, '');
  assert.equal(starsOnly?.eventTitle, 'Concert');
});

test('the preview varies authors and events, paging keeps all unique publications in order', () => {
  const base = parseMemory(photo)!;
  const list = ['a','b','c','d','e','f'].map((postId, i) => ({
    ...base, postId, eventId: i < 3 ? 'first' : postId, authorId: i < 3 ? postId : 'same',
  }));
  assert.deepEqual(memoryPreview(list).map(item => item.postId), ['a','b','d','e']);
  assert.deepEqual(mergeMemoryPage(list.slice(0, 3), [...list.slice(2), list[5]]), list);
});

test('returning rotates the preview without changing the feed cursor', () => {
  const values = [1, 2, 3];
  assert.deepEqual(rotatePreview(values, 4), [2,3,1]);
  assert.deepEqual(values, [1,2,3]);
  assert.deepEqual(rotatePreview([], 1), []);
});
