import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { persistStorage } from '@/store/persistStorage';
import {
  TerritoryOverviewService,
  type TerritoryOverview,
  type TerritoryOverviewQuery,
} from '@/services/territory-overview.service';
import {
  freezeVisitThreshold,
  localDayStartIso,
  localDateKey,
  type TerritoryPoint,
} from '@/utils/territory-activity';
import { TERRITORY_CACHE_TTL } from '@/utils/territory-cache';

const VISIT_KEY = 'home-last-successful-visit-v1';
const CACHE_MS = TERRITORY_CACHE_TTL.overviewMs;

const sessionThresholds = new Map<string, string | null>();
const sessionVisitWritten = new Set<string>();
let visitWrites = Promise.resolve();
let visitNumber = 0;
const overviewCache = new Map<string, { at: number; data: TerritoryOverview }>();

type VisitMap = Record<string, string>;

const readVisits = (raw: string | null): VisitMap => {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
    );
  } catch {
    return {};
  }
};

export function useTerritoryOverview(input: {
  enabled: boolean;
  snapped: TerritoryPoint | null;
  cellKey: string | null;
  radiusKm: number;
  userKey: string;
  previewDay?: string;
}) {
  const { enabled, snapped, cellKey, radiusKm, userKey, previewDay } = input;
  const [snapshot, setSnapshot] = useState<{ key: string; data: TerritoryOverview }>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visit, setVisit] = useState(visitNumber);
  const [since, setSince] = useState<string | null>(null);
  const [readyKey, setReadyKey] = useState('');
  const [now, setNow] = useState(() => new Date());
  const requestRef = useRef(0);
  const territoryKey = cellKey ? `${userKey}:${cellKey}:${radiusKm}${previewDay ? ':' + previewDay : ''}` : '';

  const overview = enabled && snapshot?.key === territoryKey ? snapshot.data : null;
  const visitReady = enabled && Boolean(territoryKey) && readyKey === territoryKey;

  useEffect(() => {
    requestRef.current++;
    setReadyKey('');
    setError(null);
    setSince(null);
    if (!enabled || !territoryKey) return;
    if (previewDay) { setReadyKey(territoryKey); return; }
    let cancelled = false;
    void visitWrites.then(() => persistStorage.getItem(VISIT_KEY)).then((raw) => {
      if (cancelled) return;
      const stored = readVisits(raw)[territoryKey] ?? null;
      setSince(freezeVisitThreshold(sessionThresholds, territoryKey, stored));
    }).catch(() => { if (!cancelled) setSince(null); }).finally(() => {
      if (!cancelled) setReadyKey(territoryKey);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, territoryKey, previewDay, visit]);

  const load = useCallback((force = false) => {
    if (!enabled || !visitReady || !snapped || !cellKey) return Promise.resolve();
    const clock = new Date();
    const currentNow = previewDay && previewDay !== localDateKey(clock) ? new Date(previewDay + 'T12:00:00') : clock;
    setNow(currentNow);
    const dayStart = localDayStartIso(currentNow);
    const cacheKey = `${previewDay ?? 'live'}:${userKey}:${cellKey}:${radiusKm}:${dayStart}:${since ?? ''}`;
    const request = ++requestRef.current;
    const rememberVisit = () => {
      const visitKey = `${userKey}:${cellKey}:${radiusKm}`;
      if (previewDay || sessionVisitWritten.has(visitKey)) return;
      sessionVisitWritten.add(visitKey);
      visitWrites = visitWrites.then(async () => {
        const visits = readVisits(await persistStorage.getItem(VISIT_KEY));
        visits[visitKey] = currentNow.toISOString();
        await persistStorage.setItem(VISIT_KEY, JSON.stringify(visits));
      }).catch(() => { sessionVisitWritten.delete(visitKey); });
    };
    const cached = overviewCache.get(cacheKey);
    if (!force && cached && Date.now() - cached.at < CACHE_MS) {
      setSnapshot({ key: territoryKey, data: cached.data });
      rememberVisit();
      setError(null);
      setLoading(false);
      return Promise.resolve();
    }
    setLoading(true);
    setError(null);
    const query: TerritoryOverviewQuery = {
      latitude: snapped.latitude,
      longitude: snapped.longitude,
      radiusKm,
      dayStart,
      now: currentNow.toISOString(),
      since,
    };
    return TerritoryOverviewService.get(query)
      .then(async (data) => {
        if (request !== requestRef.current) return;
        overviewCache.set(cacheKey, { at: Date.now(), data });
        if (overviewCache.size > 32) overviewCache.delete([...overviewCache.keys()][0]);
        setSnapshot({ key: territoryKey, data });
        rememberVisit();
      })
      .catch((reason: unknown) => {
        if (request !== requestRef.current) return;
        setError(reason instanceof Error ? reason.message : 'La mise à jour du territoire est indisponible.');
      })
      .finally(() => {
        if (request === requestRef.current) setLoading(false);
      });
  }, [cellKey, enabled, radiusKm, since, snapped, userKey, visitReady, previewDay, territoryKey]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!enabled || previewDay) return;
    const timer = setInterval(() => setNow(new Date()), 60_000);
    let background = false;
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'background') background = true;
      if (state === 'active' && background) {
        background = false;
        overviewCache.clear();
        sessionThresholds.clear();
        sessionVisitWritten.clear();
        requestRef.current++;
        setReadyKey('');
        setVisit(++visitNumber);
      }
    });
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, [enabled, previewDay]);

  return {
    overview,
    loading: enabled && Boolean(snapped) && (!visitReady || loading || (!overview && !error)),
    error,
    since,
    now,
    refresh: () => load(true),
  };
}
