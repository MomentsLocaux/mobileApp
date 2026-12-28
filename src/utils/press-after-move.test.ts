import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  movedBeyondPressSlop,
  readPressPoint,
  shouldIgnorePressAfterMove,
} from './press-after-move';

describe('press after move', () => {
  it('keeps a stationary tap and ignores a carousel swipe', () => {
    assert.equal(movedBeyondPressSlop({ x: 40, y: 80 }, { x: 42, y: 81 }), false);
    assert.equal(movedBeyondPressSlop({ x: 40, y: 80 }, { x: 78, y: 84 }), true);
    assert.equal(movedBeyondPressSlop(null, { x: 40, y: 80 }), false);
  });

  it('reads page coordinates and ignores a locked carousel release', () => {
    assert.deepEqual(readPressPoint({ nativeEvent: { pageX: 12, pageY: 34 } }), { x: 12, y: 34 });
    assert.equal(readPressPoint({ nativeEvent: {} }), null);
    assert.equal(shouldIgnorePressAfterMove({ carouselLocked: true }), true);
    assert.equal(shouldIgnorePressAfterMove({ moved: true }), true);
    assert.equal(shouldIgnorePressAfterMove({
      start: { x: 40, y: 80 },
      end: { x: 41, y: 80 },
    }), false);
  });
});
