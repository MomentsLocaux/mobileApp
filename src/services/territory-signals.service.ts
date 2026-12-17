import { supabase } from '@/lib/supabase/client';
import {
  TERRITORY_PULSE_KINDS,
  type TerritoryPulseKind,
} from '@/utils/territory-pulse';

import { asCount, asText, asUuid, asViewKey, parseMemory, type TerritoryMemory } from '@/utils/territory-memory';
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

const parsePulse = (value: unknown): TerritoryPulseItem | null => {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const kind = TERRITORY_PULSE_KINDS.find((item) => item === row.kind);
  const eventId = asUuid(row.event_id);
  const title = asText(row.title);
  if (!kind || !eventId || !title) return null;
  const postId = asUuid(row.post_id);
  const viewKey = asViewKey(row.view_key);
  const count = row.count == null ? null : asCount(row.count);
  return {
    kind,
    eventId,
    postId: postId || null,
    viewKey: viewKey || null,
    title,
    city: asText(row.city) || null,
    occurredAt: asText(row.occurred_at) || null,
    count,
    live: row.live === true,
  };
};

const load = async (name: 'list_territory_memories' | 'list_territory_pulse', query: TerritorySignalsQuery) => {
  const { data, error } = await supabase.rpc(name, {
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
    const rows = error ? await load('list_territory_memories', query) : rowsOf(data);
    return rows.map(parseMemory).filter((row): row is TerritoryMemory => row != null);
  },

  async pulse(query: TerritorySignalsQuery): Promise<TerritoryPulseItem[]> {
    const { data, error } = await supabase.rpc('list_territory_pulse', {
      p_lat: query.latitude,
      p_lon: query.longitude,
      p_radius_km: query.radiusKm,
      p_now: query.now,
      p_day_start: query.dayStart ?? null,
    });
    if (error) {
      if (isMissingFunction(error)) return [];
      throw error;
    }
    return rowsOf(data).map(parsePulse).filter((row): row is TerritoryPulseItem => row != null);
  },
};
