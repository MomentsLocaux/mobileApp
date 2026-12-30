import { useCallback, useRef, useState } from 'react';
import { AppState, InteractionManager } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  TerritorySignalsService,
  type TerritoryMemory,
} from '@/services/territory-signals.service';
import { localDayStartIso, type TerritoryPoint } from '@/utils/territory-activity';
import { isCacheFresh, TERRITORY_CACHE_TTL } from '@/utils/territory-cache';
type Options = {
  enabled: boolean;
  albumEnabled: boolean;
  userKey: string;
  center: TerritoryPoint | null;
  radiusKm: number;
  now: Date;
};

type Snapshot = {
  key: string;
  memoryError: boolean;
  memories: TerritoryMemory[];
};

type CacheEntry = Snapshot & { memoriesAt: number };

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<CacheEntry | null>>();

const trimCache = () => {
  if (cache.size <= 8) return;
  const oldest = [...cache.entries()].sort((a, b) => a[1].memoriesAt - b[1].memoriesAt)[0];
  if (oldest) cache.delete(oldest[0]);
};

async function readSignals(
  key: string,
  query: { latitude: number; longitude: number; radiusKm: number; now: string; dayStart: string },
  force: boolean,
): Promise<CacheEntry | null> {
  const hit = cache.get(key);
  const clock = Date.now();
  const memoriesFresh = !force && hit != null && !hit.memoryError && isCacheFresh(hit.memoriesAt, clock, TERRITORY_CACHE_TTL.memoriesMs);
  if (hit && memoriesFresh) return hit;
  const pending = inflight.get(key);
  if (!force && pending) return pending;

  const promise = (async () => {
    try {
      const rows = await TerritorySignalsService.memories(query);
      const next = {
        key, memoryError: false, memoriesAt: Date.now(),
        memories: rows.filter(memory => Date.parse(memory.publishedAt) <= Date.parse(query.now)),
      };
      cache.set(key, next);
      trimCache();
      return next;
    } catch {
      return { key, memoryError: true, memories: [], memoriesAt: 0 };
    }
  })();
  inflight.set(key, promise);
  try {
    return await promise;
  } finally {
    if (inflight.get(key) === promise) inflight.delete(key);
  }
}

export function useTerritorySignals({ enabled, albumEnabled, userKey, center, radiusKm, now }: Options) {
  const latitude = center?.latitude ?? null;
  const longitude = center?.longitude ?? null;
  const dayKey = localDayStartIso(now).slice(0, 10);
  const key = enabled && albumEnabled && center ? `${userKey}:${latitude}:${longitude}:${radiusKm}:${albumEnabled}:${dayKey}` : null;
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const requestRef = useRef(0);

  const load = useCallback(async (force = false) => {
    const request = ++requestRef.current;
    if (!key || latitude == null || longitude == null) {
      setSnapshot(null);
      return;
    }
    const clock = new Date();
    const query = {
      latitude,
      longitude,
      radiusKm,
      now: clock.toISOString(),
      dayStart: localDayStartIso(clock),
    };
    const next = await readSignals(key, query, force);
    if (request !== requestRef.current || !next) return;
    setSnapshot(next);
  }, [key, latitude, longitude, radiusKm]);

  useFocusEffect(useCallback(() => {
    let cancelled = false;
    let started = false;
    const start = () => {
      if (cancelled || started) return;
      started = true;
      void load(false);
    };
    const cached = key ? cache.get(key) : null;
    if (cached && key && isCacheFresh(cached.memoriesAt, Date.now(), TERRITORY_CACHE_TTL.memoriesMs)) setSnapshot(cached);
    else setSnapshot(previous => previous?.key === key ? previous : null);
    const interaction = InteractionManager.runAfterInteractions(start);
    const fallback = setTimeout(start, 400);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load(true);
    });
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void load(false);
    }, 60_000);
    return () => {
      cancelled = true;
      requestRef.current += 1;
      interaction.cancel();
      clearTimeout(fallback);
      listener.remove();
      clearInterval(timer);
    };
  }, [key, load]));

  const current = snapshot?.key === key ? snapshot : null;
  const memories = current?.memories ?? [];
  const nextMemories = useCallback((cursor: TerritoryMemory) => {
    if (!albumEnabled || !enabled || latitude == null || longitude == null) return Promise.resolve([]);
    return TerritorySignalsService.memories({
      latitude, longitude, radiusKm, now: new Date().toISOString(),
    }, cursor);
  }, [enabled, albumEnabled, latitude, longitude, radiusKm]);
  return { memories, memoryError: !!current?.memoryError, nextMemories, refresh: () => load(true), retryMemories: () => load(false) };
}
