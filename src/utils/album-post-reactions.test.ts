import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAlbumPostReactionState,
  toggleAlbumPostReaction,
} from './album-post-reactions';

test('selecting a reaction increments its count', () => {
  const next = toggleAlbumPostReaction(createAlbumPostReactionState(), 'love');
  assert.equal(next.selected, 'love');
  assert.equal(next.counts.love, 1);
});

test('selecting the active reaction removes it', () => {
  const current = createAlbumPostReactionState({ love: 3 }, 'love');
  const next = toggleAlbumPostReaction(current, 'love');
  assert.equal(next.selected, null);
  assert.equal(next.counts.love, 2);
});

test('selecting another reaction replaces the previous one', () => {
  const current = createAlbumPostReactionState({ love: 2, fire: 1 }, 'love');
  const next = toggleAlbumPostReaction(current, 'fire');
  assert.equal(next.selected, 'fire');
  assert.equal(next.counts.love, 1);
  assert.equal(next.counts.fire, 2);
});
