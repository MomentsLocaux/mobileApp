import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isAfterSearchDateHorizon,
  searchCalendarMonthCount,
  searchDateHorizonEnd,
} from './search-date-horizon';

describe('search date horizon', () => {
  it('ends on the same calendar day one year later', () => {
    assert.equal(searchDateHorizonEnd(new Date(2026, 11, 27, 18)), '2027-12-27');
  });

  it('clamps 29 February to 28 February on a non-leap year', () => {
    assert.equal(searchDateHorizonEnd(new Date(2024, 1, 29, 12)), '2025-02-28');
  });

  it('covers every month from the current month through the horizon month', () => {
    assert.equal(searchCalendarMonthCount(new Date(2026, 11, 27, 12)), 13);
    assert.equal(searchCalendarMonthCount(new Date(2026, 0, 1, 12)), 13);
  });

  it('rejects days after the one-year horizon', () => {
    const today = new Date(2026, 11, 27, 12);
    assert.equal(isAfterSearchDateHorizon('2027-12-27', today), false);
    assert.equal(isAfterSearchDateHorizon('2027-12-28', today), true);
  });
});
