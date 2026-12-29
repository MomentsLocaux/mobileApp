import { getWeekendWindow } from './event-date-windows';
import { getEffectiveEventEnd, hasOpeningBetween, isEventLive } from './event-status';

export type ScheduleRow = {
  id: string;
  starts_at: string;
  ends_at: string | null;
  operating_hours: unknown;
  published_at: string | null;
  is_free: boolean | null;
};

export function scheduleWindows(clock: Date, previewDay?: string) {
  const day = previewDay ? new Date(previewDay + 'T00:00:00') : new Date(clock);
  day.setHours(0, 0, 0, 0);
  const at = (hour: number) => {
    const d = new Date(day);
    d.setHours(hour);
    return d.getTime();
  };
  const weekend = getWeekendWindow(day);
  return {
    start: previewDay ? day.getTime() : clock.getTime(),
    day: day.getTime(),
    noon: at(12),
    evening: at(18),
    midnight: at(24),
    nextEnd: at(48),
    weekendStart: weekend.start.getTime(),
    weekendEnd: weekend.end.getTime() + 1,
  };
}

export function scheduleIds(rows: ScheduleRow[], clock: Date, previewDay?: string) {
  const w = scheduleWindows(clock, previewDay);
  const ids: Record<
    'now' | 'today' | 'afternoon' | 'tonight' | 'tomorrow' | 'weekend' | 'recent' | 'free',
    string[]
  > = { now: [], today: [], afternoon: [], tonight: [], tomorrow: [], weekend: [], recent: [], free: [] };
  for (const row of rows) {
    const start = Date.parse(row.starts_at);
    const end = getEffectiveEventEnd(row, clock)?.getTime();
    if (!Number.isFinite(start) || end == null || end < w.start) continue;
    const overlaps = (from: number, to: number) => {
      const first = Math.max(from, w.start, start);
      const last = Math.min(to, end + 1);
      return first < last && hasOpeningBetween(row, first, last);
    };
    if (overlaps(w.day, w.midnight)) {
      ids.today.push(row.id);
      if (row.is_free) ids.free.push(row.id);
      if (!previewDay && isEventLive(row, clock)) ids.now.push(row.id);
      if (overlaps(w.noon, w.evening)) ids.afternoon.push(row.id);
      if (overlaps(w.evening, w.midnight)) ids.tonight.push(row.id);
    }
    if (overlaps(w.midnight, w.nextEnd)) ids.tomorrow.push(row.id);
    if (overlaps(w.weekendStart, w.weekendEnd)) ids.weekend.push(row.id);
    const age = clock.getTime() - Date.parse(row.published_at ?? '');
    if (age >= 0 && age <= 86400000) ids.recent.push(row.id);
  }
  return ids;
}
export type ScheduleMetric = keyof ReturnType<typeof scheduleIds>;
