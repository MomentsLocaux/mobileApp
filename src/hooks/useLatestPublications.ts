import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { supabase } from '@/lib/supabase/client';
import { getBoundsFromRadiusKm } from '@/utils/search-helpers';
import { homeDistanceKm } from '@/utils/home-feed';
import { readDiscoveryViews } from '@/store/discoveryViews';
import { publicationQueue, DAY, type Publication } from '@/utils/publications';
import type { TerritoryPoint } from '@/utils/territory-activity';

// Only fetch lightweight metadata for the counter. Full cards load 20 at a time.
async function latestInRadius(
  latitude: number,
  longitude: number,
  radius: number,
  signal: AbortSignal,
  hidden: ReadonlySet<string>,
  now: number,
) {
  const { sw, ne } = getBoundsFromRadiusKm(latitude, longitude, radius * 1.03);
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  const rows = new Map<string, Publication>();
  const iso = new Date(now).toISOString();
  let cursor: Publication | undefined;
  for (;;) {
    let query = supabase
      .from('events')
      .select('id,latitude,longitude,published_at')
      .eq('status', 'published')
      .eq('visibility', 'public')
      .is('cancelled_at', null)
      .lte('published_at', iso)
      .gte('published_at', new Date(now - 60 * DAY).toISOString())
      .or(`ends_at.gte.${iso},and(ends_at.is.null,starts_at.gte.${day.toISOString()})`)
      .gte('latitude', sw[1])
      .lte('latitude', ne[1])
      .gte('longitude', sw[0])
      .lte('longitude', ne[0])
      .order('published_at', { ascending: false })
      .order('id')
      .limit(200);
    if (cursor)
      query = query.or(
        `published_at.lt.${cursor.published_at},and(published_at.eq.${cursor.published_at},id.gt.${cursor.id})`,
      );
    const { data, error } = await query.abortSignal(signal);
    if (error || !data) throw new Error('Publications indisponibles');
    for (const row of data) {
      if (!hidden.has(row.id) && homeDistanceKm(latitude, longitude, row.latitude, row.longitude) <= radius)
        rows.set(row.id, row);
    }
    if (data.length < 200) break;
    cursor = data[data.length - 1] as Publication;
    if (
      Date.parse(cursor.published_at) < now - 30 * DAY &&
      [...rows.values()].filter((r) => Date.parse(r.published_at) >= now - 30 * DAY).length >= 5
    )
      break;
  }
  return [...rows.values()];
}

export function useLatestPublications(
  center: TerritoryPoint | null,
  radius: number,
  now: Date,
  refreshing: boolean,
  owner: string,
  hidden: ReadonlySet<string>,
) {
  const lat = center?.latitude,
    lon = center?.longitude;
  const zone = [owner, lat, lon, radius].join(':');
  const focused = useIsFocused();
  const [result, setResult] = useState<{ zone: string; rows: Publication[]; error?: boolean }>();
  const [attempt, retry] = useState(0);
  const period = Math.floor(now.getTime() / 300000);
  useEffect(() => {
    if (!focused || !center) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') retry((n) => n + 1);
    });
    return () => sub.remove();
  }, [focused, center]);
  useEffect(() => {
    if (lat == null || lon == null || !focused || refreshing) return;
    const controller = new AbortController();
    const at = Date.now();
    void Promise.all([
      latestInRadius(lat, lon, radius, controller.signal, hidden, at),
      readDiscoveryViews(owner, controller.signal),
    ])
      .then(([rows, views]) => {
        if (!controller.signal.aborted) setResult({ zone, rows: publicationQueue(rows, views, at) });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setResult((prev) => ({ zone, rows: prev?.zone === zone ? prev.rows : [], error: true }));
      });
    return () => controller.abort();
  }, [lat, lon, radius, zone, owner, focused, refreshing, period, hidden, attempt]);
  return {
    rows: result?.zone === zone ? result.rows.filter((row) => !hidden.has(row.id)) : [],
    ready: result?.zone === zone,
    error: result?.zone === zone && result.error,
    retry: () => retry((n) => n + 1),
  };
}
