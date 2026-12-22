import test from 'node:test';
import assert from 'node:assert/strict';
import { dismissFilterPull, filterPullDistance } from './filter-sheet-pull';

test('swiping through the filter list only starts a pull at the top', () => {
  let drag = filterPullDistance(260, 0, 130);
  drag = filterPullDistance(12, drag, 150);
  assert.equal(drag, 0);
  drag = filterPullDistance(0, drag, 9);
  assert.equal(dismissFilterPull(drag, 1800, 800), false);
  drag = filterPullDistance(0, drag, 110);
  assert.equal(dismissFilterPull(drag, 0, 800), true);
  assert.equal(filterPullDistance(5, drag, 8), 0);
});

test('filter sheet resists taps and reversals, accepts a deliberate downward flick', () => {
  assert.equal(filterPullDistance(0, 24, -45), 0);
  assert.equal(dismissFilterPull(30, 2000, 800), false);
  assert.equal(dismissFilterPull(40, 1000, 800), true);
  assert.equal(dismissFilterPull(120, -500, 800), false);
  assert.equal(dismissFilterPull(90, 0, 540), true);
  assert.equal(dismissFilterPull(90, 0, 840), false);
});
