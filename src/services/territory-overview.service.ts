import { supabase } from '@/lib/supabase/client';
import {
  scoreTerritoryActivity,
  territoryActivityLegend,
  type TerritoryActivityScore,
} from '@/utils/territory-activity';

export type TerritoryMetric = 'today' | 'free' | 'recent' | 'sinceVisit';

export type TerritoryOverview = TerritoryActivityScore & {
  legend: string | null;
  counts: Record<TerritoryMetric, number> & { catalog14d: number; window: number };
  ids: Record<TerritoryMetric, string[]>;
  truncated: Record<TerritoryMetric, boolean>;
  dominantCity: string | null;
  scheduleUncertain: number;
  radiusKm: number;
};

export type TerritoryOverviewQuery = {
  latitude: number;
  longitude: number;
  radiusKm: number;
  dayStart: string;
  now: string;
  since: string | null;
};

const asCount = (value: unknown) => {
  const count = Number(value);
  return Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
};

const asIds = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((id): id is string => typeof id === 'string' && id.length > 0).slice(0, 80)
    : [];

const isMissingFunction = (error: { code?: string; message?: string }) => {
  const code = String(error.code || '');
  const message = String(error.message || '').toLowerCase();
  return code === 'PGRST202' || code === '42883' || message.includes('could not find the function');
};

export const TerritoryOverviewService = {
  async get(query: TerritoryOverviewQuery): Promise<TerritoryOverview> {
    const { data, error } = await supabase.rpc('get_territory_overview', {
      p_lat: query.latitude,
      p_lon: query.longitude,
      p_radius_km: query.radiusKm,
      p_day_start: query.dayStart,
      p_now: query.now,
      p_since: query.since,
    });
    if (error) {
      if (isMissingFunction(error)) {
        throw new Error('Le calcul du territoire n’est pas encore disponible.');
      }
      throw new Error('La mise à jour du territoire est indisponible.');
    }
    const row = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    const score = scoreTerritoryActivity({
      windowCount: asCount(row.window_count),
      categoryCount: asCount(row.category_count),
      temporality: asCount(row.temporality),
      proximity: asCount(row.proximity),
      catalog14d: asCount(row.catalog14d),
      radiusKm: asCount(row.radius_km) || query.radiusKm,
    });
    return {
      ...score,
      legend: score.index == null ? null : territoryActivityLegend(score.index),
      counts: {
        today: asCount(row.today_count),
        free: asCount(row.free_count),
        recent: asCount(row.recent_count),
        sinceVisit: asCount(row.since_count),
        catalog14d: asCount(row.catalog14d),
        window: asCount(row.window_count),
      },
      ids: {
        today: asIds(row.today_ids),
        free: asIds(row.free_ids),
        recent: asIds(row.recent_ids),
        sinceVisit: asIds(row.since_ids),
      },
      truncated: {
        today: row.today_truncated === true,
        free: row.free_truncated === true,
        recent: row.recent_truncated === true,
        sinceVisit: row.since_truncated === true,
      },
      dominantCity: typeof row.dominant_city === 'string' && row.dominant_city.trim()
        ? row.dominant_city.trim()
        : null,
      scheduleUncertain: asCount(row.schedule_uncertain),
      radiusKm: asCount(row.radius_km) || query.radiusKm,
    };
  },
};
