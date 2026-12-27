import { toDateOnlyString } from './date-range-selection';

/** Last selectable search day: the same calendar date one year ahead. */
export function searchDateHorizonEnd(today: Date = new Date()): string {
  const year = today.getFullYear() + 1;
  const month = today.getMonth();
  const lastDayOfMonth = new Date(year, month + 1, 0).getDate();
  const day = Math.min(today.getDate(), lastDayOfMonth);
  return toDateOnlyString(new Date(year, month, day, 12));
}

export function searchCalendarMonthCount(today: Date = new Date()): number {
  const end = searchDateHorizonEnd(today);
  const endYear = Number(end.slice(0, 4));
  const endMonth = Number(end.slice(5, 7));
  return (endYear - today.getFullYear()) * 12 + (endMonth - (today.getMonth() + 1)) + 1;
}

export function isAfterSearchDateHorizon(day: string, today: Date = new Date()): boolean {
  return day > searchDateHorizonEnd(today);
}
