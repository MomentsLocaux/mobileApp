import { useCallback, useRef, useState } from 'react';
import { AppState, InteractionManager } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  TerritorySignalsService,
  type TerritoryMemory,
  type TerritoryPulseItem,
} from '@/services/territory-signals.service';
import { localDayStartIso, type TerritoryPoint } from '@/utils/territory-activity';
import { isCacheFresh, TERRITORY_CACHE_TTL } from '@/utils/territory-cache';
import { memoryPreview } from '@/utils/territory-memory';
import { isVisiblePulseItem } from '@/utils/territory-pulse';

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
  pulse: TerritoryPulseItem[];
};

type CacheEntry = Snapshot & { memoriesAt: number; pulseAt: number };

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<CacheEntry | null>>();

const trimCache = () => {
  if (cache.size <= 8) return;
  const oldest = [...cache.entries()].sort((a, b) => a[1].pulseAt - b[1].pulseAt)[0];
  if (oldest) cache.delete(oldest[0]);
};

async function readSignals(
  key: string,
  query: { latitude: number; longitude: number; radiusKm: number; now: string; dayStart: string },
  albumEnabled: boolean,
  force: boolean,
): Promise<CacheEntry | null> {
  const hit = cache.get(key);
  const clock = Date.now();
  const memoriesFresh = !force && hit != null && !hit.memoryError && isCacheFresh(hit.memoriesAt, clock, TERRITORY_CACHE_TTL.memoriesMs);
  const pulseFresh = !force && hit != null && isCacheFresh(hit.pulseAt, clock, TERRITORY_CACHE_TTL.pulseMs);
  if (hit && memoriesFresh && pulseFresh) return hit;
  const pending = inflight.get(key);
  if (!force && pending) return pending;

  const promise = (async () => {
    const [album, activity] = await Promise.allSettled([
      memoriesFresh ? Promise.resolve(hit?.memories ?? []) : albumEnabled ? TerritorySignalsService.memories(query) : Promise.resolve([]),
      pulseFresh ? Promise.resolve(hit?.pulse ?? []) : TerritorySignalsService.pulse(query),
    ]);
    const next: CacheEntry = {
      key,
      memoryError: album.status === 'rejected',
      memories: album.status === 'fulfilled'
        ? album.value.filter((memory) => Date.parse(memory.publishedAt) <= Date.parse(query.now))
        : hit?.memories ?? [],
      pulse: activity.status === 'fulfilled' ? activity.value : hit?.pulse ?? [],
      memoriesAt: album.status === 'fulfilled' && !memoriesFresh ? Date.now() : hit?.memoriesAt ?? 0,
      pulseAt: activity.status === 'fulfilled' && !pulseFresh ? Date.now() : hit?.pulseAt ?? 0,
    };
    if (album.status === 'fulfilled' || activity.status === 'fulfilled' || hit) {
      cache.set(key, next);
      trimCache();
    }
    return next;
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
  const key = enabled && center ? `${userKey}:${latitude}:${longitude}:${radiusKm}:${albumEnabled}:${dayKey}` : null;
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
    const next = await readSignals(key, query, albumEnabled, force);
    if (request !== requestRef.current || !next) return;
    setSnapshot(next);
  }, [albumEnabled, key, latitude, longitude, radiusKm]);

  useFocusEffect(useCallback(() => {
    let cancelled = false;
    let started = false;
    const start = () => {
      if (cancelled || started) return;
      started = true;
      void load(false);
    };
    const cached = key ? cache.get(key) : null;
    if (cached && key) setSnapshot(cached);
    const interaction = InteractionManager.runAfterInteractions(start);
    const fallback = setTimeout(start, 400);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load(false);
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
  const preview = memoryPreview(memories);
  const pulse = current?.pulse.filter((item) => isVisiblePulseItem(item, preview, now)) ?? [];
  const nextMemories = useCallback((cursor: TerritoryMemory) => {
    if (!albumEnabled || !enabled || latitude == null || longitude == null) return Promise.resolve([]);
    return TerritorySignalsService.memories({
      latitude, longitude, radiusKm, now: new Date().toISOString(),
    }, cursor);
  }, [enabled, albumEnabled, latitude, longitude, radiusKm]);
  return { memories, memoryError: !!current?.memoryError, pulse, nextMemories, refresh: () => load(true), retryMemories: () => load(false) };
}
