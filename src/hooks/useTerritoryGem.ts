import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { EventsService } from '@/services/events.service';
import { TerritoryGemService, type TerritoryGem, type TerritoryGemQuery } from '@/services/territory-gem.service';
import type { EventWithCreator } from '@/types/database';
import { localDateKey, localDayStartIso, nearestTerritoryRadius, type TerritoryPoint } from '@/utils/territory-activity';
import { isCacheFresh, TERRITORY_CACHE_TTL } from '@/utils/territory-cache';

type GemCacheEntry = { at: number; gem: TerritoryGem | null; event: EventWithCreator | null };
const gemCache = new Map<string, GemCacheEntry>();

type Options = {
  enabled: boolean;
  userKey: string;
  center: TerritoryPoint | null;
  radiusKm: number;
  now: Date;
};

export function useTerritoryGem({ enabled, userKey, center, radiusKm, now }: Options) {
  const latitude = center?.latitude ?? null;
  const longitude = center?.longitude ?? null;
  const day = localDateKey(now);
  const bucket = nearestTerritoryRadius(radiusKm);
  const key = enabled && center ? JSON.stringify([userKey, latitude, longitude, bucket, day]) : '';
  const [snapshot, setSnapshot] = useState<{ key: string; data: GemCacheEntry }>();
  const [revealing, setRevealing] = useState(false);
  const requestRef = useRef(0);
  const invalidate = useCallback(() => { requestRef.current += 1; }, []);
  const opening = useRef(false);

  const remember = (cacheKey: string, nextGem: TerritoryGem | null, nextEvent: EventWithCreator | null) => {
    const data = { at: Date.now(), gem: nextGem, event: nextEvent };
    gemCache.set(cacheKey, data);
    setSnapshot({ key: cacheKey, data });
    if (gemCache.size > 8) {
      const oldest = [...gemCache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (oldest) gemCache.delete(oldest[0]);
    }
  };

  const load = useCallback(async (reveal = false, force = false) => {
    if (!key || latitude == null || longitude == null || opening.current) return null;
    const request = ++requestRef.current;
    const cached = gemCache.get(key);
    if (!reveal && !force && cached && isCacheFresh(cached.at, Date.now(), TERRITORY_CACHE_TTL.gemMs)) {
      setSnapshot({ key, data: cached });
      return null;
    }
    const clock = new Date();
    const query: TerritoryGemQuery = {
      latitude, longitude, radiusKm: bucket, localDate: day,
      dayStart: localDayStartIso(clock), now: clock.toISOString(),
    };
    if (reveal) {
      opening.current = true;
      setRevealing(true);
    }
    try {
      const next = await TerritoryGemService.get(query, reveal);
      if (request !== requestRef.current) return null;
      if (next?.status !== 'revealed') {
        remember(key, next, null);
        return null;
      }
      const [event] = await EventsService.getEventsByIds([next.eventId]);
      if (request !== requestRef.current) return null;
      // Commit the gem and its visible event together so the opening never loses its host.
      if (!event || event.cancelled_at || event.status !== 'published' || event.visibility !== 'public' || event.id !== next.eventId) {
        remember(key, null, null);
        return null;
      }
      remember(key, next, event);
      return next;
    } catch {
      // Keep the sealed card available for a retry on temporary network errors.
      return null;
    } finally {
      if (request === requestRef.current && reveal) {
        opening.current = false;
        setRevealing(false);
      }
    }
  }, [bucket, day, key, latitude, longitude]);

  useEffect(() => {
    opening.current = false;
    setRevealing(false);
    void load();
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void load(false, true);
    });
    return () => {
      invalidate();
      listener.remove();
    };
  }, [invalidate, load]);

  const current = snapshot?.key === key ? snapshot.data : null;
  return {
    key,
    gem: current?.gem ?? null,
    event: current?.event ?? null,
    revealing,
    reveal: () => load(true),
    refresh: () => load(false, true),
  };
}
