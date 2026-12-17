import type { TerritoryPulseKind } from '@/utils/territory-pulse';
import { supabase } from '@/lib/supabase/client';
import { parseMemory, type TerritoryMemory } from '@/utils/territory-memory';
export type { TerritoryMemory } from '@/utils/territory-memory';

export type TerritoryPulseItem = {
  kind: TerritoryPulseKind;
  eventId: string;
  postId: string | null;
  viewKey: string | null;
  title: string;
  city: string | null;
  occurredAt: string | null;
  count: number | null;
  live: boolean;
};

export type TerritorySignalsQuery = {
  latitude: number;
  longitude: number;
  radiusKm: number;
  now: string;
  dayStart?: string;
};

const isMissingFunction = (error: { code?: string; message?: string }) => {
  const code = String(error.code || '');
  const message = String(error.message || '').toLowerCase();
  return code === 'PGRST202' || code === '42883' || message.includes('could not find the function');
};

const rowsOf = (value: unknown) => (Array.isArray(value) ? value : []);

const load = async (query: TerritorySignalsQuery) => {
  const { data, error } = await supabase.rpc('list_territory_memories', {
    p_lat: query.latitude,
    p_lon: query.longitude,
    p_radius_km: query.radiusKm,
    p_now: query.now,
  });
  if (error) {
    if (isMissingFunction(error)) return [];
    throw error;
  }
  return rowsOf(data);
};

export const TerritorySignalsService = {
  async memories(query: TerritorySignalsQuery, cursor?: TerritoryMemory): Promise<TerritoryMemory[]> {
    if (cursor?.legacy) return [];
    const { data, error } = await supabase.rpc('list_territory_memories_v2', {
      p_lat: query.latitude, p_lon: query.longitude, p_radius_km: query.radiusKm,
      p_before: cursor?.publishedAt ?? null, p_id: cursor?.postId ?? null,
    });
    if (error && (!isMissingFunction(error) || cursor)) throw error;
    const rows = error ? await load(query) : rowsOf(data);
    return rows.map(parseMemory).filter((row): row is TerritoryMemory => row != null);
  },
};
