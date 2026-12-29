import { useEffect, useMemo, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { supabase } from '@/lib/supabase/client';
import { scheduleIds, scheduleWindows, type ScheduleRow } from '@/utils/home-schedule';
import { homeDistanceKm } from '@/utils/home-feed';
import type { Widget } from '@/utils/home-preferences';
import { getBoundsFromRadiusKm } from '@/utils/search-helpers';

// Read only scheduling fields. Page by primary key so an API page limit never becomes a count.
async function load(
  lat: number,
  lon: number,
  radius: number,
  day: number,
  until: number,
  recent: boolean,
  signal: AbortSignal,
) {
  const bounds = getBoundsFromRadiusKm(lat, lon, radius * 1.03);
  const from = new Date(day).toISOString();
  const to = new Date(until).toISOString();
  const dates = `and(starts_at.lt.${to},or(ends_at.gte.${from},and(ends_at.is.null,starts_at.gte.${from})))`;
  const filter = recent
    ? `${dates},published_at.gte.${new Date(Date.now() - 86400000).toISOString()}`
    : dates;
  const rows: ScheduleRow[] = [];
  let cursor = '';
  while (true) {
    let query = supabase
      .from('events')
      .select('id,latitude,longitude,starts_at,ends_at,operating_hours,is_free,published_at', {
        count: 'exact',
      })
      .eq('status', 'published')
      .eq('visibility', 'public')
      .is('cancelled_at', null)
      .gte('latitude', bounds.sw[1])
      .lte('latitude', bounds.ne[1])
      .gte('longitude', bounds.sw[0])
      .lte('longitude', bounds.ne[0])
      .or(filter)
      .order('id')
      .limit(500);
    if (cursor) query = query.gt('id', cursor);
    const { data, error, count } = await query.abortSignal(signal);
    if (error || !data) throw new Error('Données indisponibles');
    for (const row of data) {
      if (homeDistanceKm(lat, lon, row.latitude, row.longitude) <= radius) rows.push(row);
    }
    if (!data.length || (count != null && count <= data.length)) break;
    cursor = data[data.length - 1].id;
  }
  return rows.sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
}

export function useHomeSchedule(
  center: { latitude: number; longitude: number } | null,
  radius: number,
  order: Widget[],
  clock: Date,
  previewDay?: string,
) {
  const lat = center?.latitude,
    lon = center?.longitude;
  const { day, midnight, nextEnd, weekendEnd } = scheduleWindows(clock, previewDay);
  const until = Math.max(
    midnight,
    order.includes('tomorrow') ? nextEnd : 0,
    order.includes('weekend') ? weekendEnd : 0,
  );
  const recent = order.includes('recent');
  const key = [lat, lon, radius, day, until, recent].join(':');
  const focused = useIsFocused();
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{ key: string; rows: ScheduleRow[] | null }>();
  const period = Math.floor(clock.getTime() / 300000);
  useEffect(() => {
    if (!focused || lat == null || lon == null) return;
    const controller = new AbortController();
    const signal = controller.signal;
    void load(lat, lon, radius, day, until, recent, signal)
      .then((rows) => {
        if (!signal.aborted) setResult({ key, rows });
      })
      .catch(() => {
        if (!signal.aborted) setResult({ key, rows: null });
      });
    return () => controller.abort();
  }, [lat, lon, radius, day, until, recent, period, attempt, key, focused]);
  const rows = result?.key === key ? result.rows : undefined;
  const ids = useMemo(() => (rows ? scheduleIds(rows, clock, previewDay) : null), [rows, clock, previewDay]);
  return { ids, error: rows === null, refresh: () => retry((n) => n + 1) };
}
