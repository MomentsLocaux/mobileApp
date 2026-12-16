import { supabase } from '@/lib/supabase/client';
import {
  TERRITORY_PULSE_KINDS,
  type TerritoryPulseKind,
} from '@/utils/territory-pulse';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HTTP_URL = /^https?:\/\/\S+$/i;

export type TerritoryMemory = {
  postId: string;
  eventId: string;
  viewKey: string;
  title: string;
  imageUrl: string;
  loveCount: number;
  applauseCount: number;
  fireCount: number;
  commentCount: number;
  publishedAt: string;
};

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

const asCount = (value: unknown) => {
  const count = Number(value);
  return Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
};

const asText = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

const asUuid = (value: unknown) => {
  const text = asText(value);
  return UUID.test(text) ? text : '';
};

const asViewKey = (value: unknown) => {
  const text = asText(value);
  const [prefix, id] = text.split(':');
  if ((prefix === 'submission' || prefix === 'official') && id && UUID.test(id)) return text;
  return '';
};

const rowsOf = (value: unknown) => (Array.isArray(value) ? value : []);

const parseMemory = (value: unknown): TerritoryMemory | null => {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const postId = asUuid(row.post_id);
  const eventId = asUuid(row.event_id);
  const viewKey = asViewKey(row.view_key);
  const title = asText(row.title);
  const imageUrl = asText(row.image_url);
  const publishedAt = asText(row.published_at);
  if (!postId || !eventId || !viewKey || !title || !HTTP_URL.test(imageUrl) || !publishedAt) return null;
  return {
    postId,
    eventId,
    viewKey,
    title,
    imageUrl,
    loveCount: asCount(row.love_count),
    applauseCount: asCount(row.applause_count),
    fireCount: asCount(row.fire_count),
    commentCount: asCount(row.comment_count),
    publishedAt,
  };
};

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
  async memories(query: TerritorySignalsQuery): Promise<TerritoryMemory[]> {
    const rows = await load('list_territory_memories', query);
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
