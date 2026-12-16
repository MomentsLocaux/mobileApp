import { supabase } from '@/lib/supabase/client';

export type TerritoryGemStatus = 'sealed' | 'revealed' | 'hidden';

export type TerritoryGem = {
  status: Exclude<TerritoryGemStatus, 'hidden'>;
  eventId: string;
  replaced: boolean;
  radiusKm: number;
};

export type TerritoryGemQuery = {
  latitude: number;
  longitude: number;
  radiusKm: number;
  localDate: string;
  dayStart: string;
  now: string;
};

const isMissingFunction = (error: { code?: string; message?: string }) => {
  const code = String(error.code || '');
  const message = String(error.message || '').toLowerCase();
  return code === 'PGRST202' || code === '42883' || message.includes('could not find the function');
};

const parseGem = (value: unknown): TerritoryGem | null => {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const status = row.status === 'sealed' || row.status === 'revealed' ? row.status : null;
  const eventId = typeof row.event_id === 'string' ? row.event_id : '';
  const radiusKm = Number(row.radius_km);
  if (!status || !eventId || !Number.isFinite(radiusKm)) return null;
  return {
    status,
    eventId,
    replaced: row.replaced === true,
    radiusKm,
  };
};

export const TerritoryGemService = {
  async get(query: TerritoryGemQuery, reveal = false): Promise<TerritoryGem | null> {
    const { data, error } = await supabase.rpc('get_territory_gem', {
      p_lat: query.latitude,
      p_lon: query.longitude,
      p_radius_km: query.radiusKm,
      p_local_date: query.localDate,
      p_day_start: query.dayStart,
      p_now: query.now,
      p_reveal: reveal,
    });
    if (error) {
      if (isMissingFunction(error)) return null;
      throw new Error('La pépite du jour est indisponible.');
    }
    return parseGem(data);
  },
};
