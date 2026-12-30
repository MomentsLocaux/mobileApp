import { mentionPayload, type Mention } from '@/utils/comment-mentions';
import { hydrateDurationBuckets } from '@/utils/event-duration-hydration';
import { normalizeDurationBucket } from '@/utils/event-duration';
import { supabase } from '@/lib/supabase/client';
import type { IBugsProvider, IDataProvider } from './types';
import type { CommentWithAuthor, Event, EventWithCreator, Profile } from '@/types/database';
import type { FeatureCollection } from 'geojson';
import { resolveEventMarkerIcon as resolveMarkerIconFromSlug } from '@/constants/category-visuals';
import {
  BUG_REPORT_ATTACHMENT_BUCKET,
  normalizeBugReportPage,
} from '@/constants/bug-report-pages';
import type { EventTimeScope } from '@/utils/event-time-scope';
import { nameQueryOrFilters } from '@/utils/event-name-search';
import { sanitizeUgcText, UGC_LIMITS } from '@/utils/ugc-sanitize';
import { mapSupabaseWriteError } from '@/utils/supabase-write-error';

const formatSupabaseError = (error: any, context: string) => {
  const mapped = mapSupabaseWriteError(error);
  if (mapped) return new Error(mapped);
  const rawMessage =
    (typeof error?.message === 'string' && error.message) || (typeof error === 'string' && error) || 'Erreur Supabase';
  const details = [error?.code, error?.details, error?.hint].filter(Boolean).join(' | ');
  return new Error(`[${context}] ${rawMessage}${details ? ` (${details})` : ''}`);
};

/** Older discovery payloads omit duration_bucket. Current RPCs return it, so this stays idle. */
async function withDurationBuckets(rows: Record<string, unknown>[], signal?: AbortSignal) {
  return hydrateDurationBuckets(rows, async ids => {
    const query = supabase.rpc('get_events_by_ids', { ids }).select('id,duration_bucket');
    const { data, error } = await (signal ? query.abortSignal(signal) : query);
    if (error) throw formatSupabaseError(error, 'getEventDurationBuckets');
    return (data || []) as { id: string; duration_bucket: unknown }[];
  });
}

const AVATAR_BUCKET = process.env.EXPO_PUBLIC_SUPABASE_AVATAR_BUCKET || 'avatar';
const EVENT_COVER_BUCKET = process.env.EXPO_PUBLIC_SUPABASE_EVENT_COVER_BUCKET || 'event-media';

const applyPublicTimeScope = <T extends { lte: Function; gt: Function; or: Function }>(
  query: T,
  timeScope: EventTimeScope,
  nowIso: string,
): T => {
  if (timeScope === 'all') return query;
  if (timeScope === 'upcoming') {
    return query.gt('starts_at', nowIso) as T;
  }
  if (timeScope === 'current') {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startOfTodayIso = startOfToday.toISOString();
    // Upcoming, explicitly still running, or same-day events without ends_at.
    // Excludes stale rows with null ends_at and old starts_at (common scraper artifact).
    return query.or(
      `starts_at.gt.${nowIso},ends_at.gte.${nowIso},and(ends_at.is.null,starts_at.gte.${startOfTodayIso})`,
    ) as T;
  }
  return query.lte('starts_at', nowIso).or(`ends_at.is.null,ends_at.gte.${nowIso}`) as T;
};

const generateEventQrToken = () => {
  try {
    const uuid = (globalThis as any)?.crypto?.randomUUID?.();
    if (typeof uuid === 'string' && uuid.length > 0) {
      return uuid.replace(/-/g, '');
    }
  } catch {
    // fallback below
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
};

const isMissingBucketError = (error: any) =>
  String(error?.message || '').toLowerCase().includes('bucket not found') ||
  String(error?.error || '').toLowerCase().includes('bucket not found');

const formatStorageUploadError = (error: any, context: string) => {
  if (isMissingBucketError(error)) {
    return new Error(`[${context}] Bucket Storage non configuré. Vérifiez la configuration Supabase.`);
  }
  return formatSupabaseError(error, context);
};

const generateUuid = () => {
  try {
    const uuid = (globalThis as any)?.crypto?.randomUUID?.();
    if (typeof uuid === 'string' && uuid.length > 0) {
      return uuid;
    }
  } catch {
    // fallback below
  }

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16);
    const nibble = char === 'x' ? value : (value & 0x3) | 0x8;
    return nibble.toString(16);
  });
};

const inferBugAttachmentExt = (uri: string, mimeType?: string, fileName?: string | null) => {
  const fromMime = mimeType?.split('/')[1]?.toLowerCase();
  if (fromMime === 'jpeg') return 'jpg';
  if (fromMime && ['png', 'webp', 'heic', 'heif', 'jpg'].includes(fromMime)) return fromMime;
  const fromName = (fileName || uri.split('?')[0] || '').split('.').pop()?.toLowerCase();
  if (fromName === 'jpeg') return 'jpg';
  if (fromName && ['png', 'webp', 'heic', 'heif', 'jpg'].includes(fromName)) return fromName;
  return 'jpg';
};

const inferBugAttachmentContentType = (ext: string, mimeType?: string) => {
  if (mimeType && mimeType.startsWith('image/')) return mimeType;
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'heic') return 'image/heic';
  if (ext === 'heif') return 'image/heif';
  return 'image/jpeg';
};

const EVENT_FULL_SELECT = `
  cancelled_at,
  id,
  creator_id,
  title,
  description,
  category,
  category_meta:event_category(slug, icon),
  subcategory,
  tags,
  starts_at,
  ends_at,
  duration_bucket,
  schedule_mode,
  recurrence_rule,
  latitude,
  longitude,
  address,
  boosted_until,
  early_access_until,
  city,
  postal_code,
  venue_name,
  visibility,
  is_free,
  price,
  cover_url,
  max_participants,
  registration_required,
  external_url,
  contact_email,
  contact_phone,
  qr_token,
  qr_generated_at,
  operating_hours,
  comments_count,
  media_count,
  rating_count,
  rating_avg,
  location,
  created_at,
  updated_at,
  status,
  refusal_reason,
  submission_source,
  ambiance,
  creator:profiles!events_creator_id_fkey(id, display_name, avatar_url, city, region),
  media:event_media(id, event_id, url, type, "order", created_at)
`;

// Ultra-light payload for the map (only what the GPU needs)
const EVENT_LIGHT_SELECT = `
  id,
  latitude,
  longitude,
  boosted_until,
  category_meta:event_category(slug, icon)
`;

// Card / list feed: enough for EventResultCard without media[] / geography embeds
// (EVENT_FULL_SELECT + media on hundreds of rows times out → empty Home).
const EVENT_CARD_SELECT = `
  cancelled_at,
  id,
  creator_id,
  title,
  description,
  category,
  category_meta:event_category(slug, icon),
  subcategory,
  tags,
  starts_at,
  ends_at,
  duration_bucket,
  schedule_mode,
  latitude,
  longitude,
  address,
  boosted_until,
  early_access_until,
  city,
  postal_code,
  venue_name,
  visibility,
  is_free,
  price,
  cover_url,
  comments_count,
  media_count,
  published_at,
  created_at,
  updated_at,
  status,
  ambiance,
  creator:profiles!events_creator_id_fkey(id, display_name, avatar_url, city, region)
`;

const pickCategoryMeta = (value: any): { slug?: string; icon?: string } | null => {
  if (Array.isArray(value)) return (value[0] as { slug?: string; icon?: string } | undefined) || null;
  if (value && typeof value === 'object') return value as { slug?: string; icon?: string };
  return null;
};

const resolveEventMarkerIcon = (categoryMetaValue: any): string => {
  const categoryMeta = pickCategoryMeta(categoryMetaValue);
  const slug = typeof categoryMeta?.slug === 'string' ? categoryMeta.slug : null;
  return resolveMarkerIconFromSlug(slug);
};

const mapViewportRowToEvent = (row: Record<string, unknown>): EventWithCreator => {
  const categorySlug = typeof row.category_slug === 'string' ? row.category_slug : null;
  const categoryIcon = typeof row.category_icon === 'string' ? row.category_icon : null;
  const creatorId = row.creator_id ? String(row.creator_id) : null;
  return {
    id: String(row.id),
    creator_id: creatorId,
    title: (row.title as string) || '',
    description: typeof row.description === 'string' ? row.description : null,
    category: row.category ? String(row.category) : null,
    subcategory: row.subcategory ? String(row.subcategory) : null,
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
    starts_at: row.starts_at ? String(row.starts_at) : null,
    ends_at: row.ends_at ? String(row.ends_at) : null,
    duration_bucket: normalizeDurationBucket(row.duration_bucket),
    schedule_mode: (row.schedule_mode as string) || null,
    latitude: row.latitude != null ? Number(row.latitude) : null,
    longitude: row.longitude != null ? Number(row.longitude) : null,
    address: (row.address as string) || null,
    city: (row.city as string) || null,
    postal_code: (row.postal_code as string) || null,
    venue_name: (row.venue_name as string) || null,
    cover_url: (row.cover_url as string) || null,
    is_free: Boolean(row.is_free),
    price: row.price != null ? Number(row.price) : null,
    boosted_until: row.boosted_until ? String(row.boosted_until) : null,
    early_access_until: row.early_access_until ? String(row.early_access_until) : null,
    status: (row.status as string) || 'published',
    visibility: (row.visibility as string) || 'public',
    comments_count: row.comments_count != null ? Number(row.comments_count) : 0,
    media_count: row.media_count != null ? Number(row.media_count) : 0,
    interests_count: row.interests_count != null ? Number(row.interests_count) : 0,
    checkins_count: row.checkins_count != null ? Number(row.checkins_count) : 0,
    operating_hours: row.operating_hours ?? null,
    media: [],
    category_meta:
      categorySlug || categoryIcon
        ? { slug: categorySlug || undefined, icon: categoryIcon || undefined }
        : null,
    creator: creatorId
      ? {
          id: creatorId,
          display_name: (row.creator_display_name as string) || null,
          avatar_url: (row.creator_avatar_url as string) || null,
        }
      : null,
  } as unknown as EventWithCreator;
};

const isRlsError = (error: any) => {
  const code = String(error?.code || '');
  const message = String(error?.message || '').toLowerCase();
  const details = String(error?.details || '').toLowerCase();
  return (
    code === '42501' ||
    message.includes('row-level security') ||
    details.includes('row-level security')
  );
};

const isMissingFunctionError = (error: any) => {
  const code = String(error?.code || '');
  const message = String(error?.message || '').toLowerCase();
  return (
    code === '42883' ||
    code === 'PGRST202' ||
    (message.includes('function') && message.includes('does not exist')) ||
    message.includes('could not find the function')
  );
};

const isDuplicateKeyError = (error: any) => {
  const code = String(error?.code || '');
  const message = String(error?.message || '').toLowerCase();
  return code === '23505' || message.includes('duplicate key value');
};

const isTransientNetworkError = (error: any) => {
  const message = String(error?.message || '').toLowerCase();
  return (
    message.includes('upstream connect error') ||
    message.includes('disconnect/reset before headers') ||
    message.includes('connection timeout') ||
    message.includes('etimedout') ||
    message.includes('network request failed') ||
    message.includes('fetch failed')
  );
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const withRetry = async <T>(operation: () => Promise<T>, attempts = 3): Promise<T> => {
  let lastError: unknown = null;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientNetworkError(error) || i === attempts - 1) {
        throw error;
      }
      await sleep(250 * (i + 1));
    }
  }
  throw lastError;
};

const getAuthedUserId = async (context: string) => {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw formatSupabaseError(userError, `${context}-auth`);
  const userId = userData.user?.id;
  if (!userId) throw formatSupabaseError('Utilisateur non authentifié', `${context}-auth`);
  return userId;
};

export const supabaseProvider: (Pick<
  IDataProvider,
  | 'listEvents'
  | 'getEventById'
  | 'createEvent'
  | 'updateEvent'
  | 'setEventMedia'
  | 'deleteEvent'
  | 'listComments'
  | 'createComment'
  | 'updateComment'
  | 'deleteComment'
  | 'reportEvent'
  | 'reportComment'
  | 'reportProfile'
  | 'reportMedia'
  | 'getProfile'
  | 'updateProfile'
  | 'earnLumo'
  | 'spendLumo'
  | 'toggleFavorite'
  | 'removeFavorite'
  | 'toggleInterest'
  | 'like'
  | 'unlike'
  | 'likeComment'
  | 'likeMedia'
  | 'uploadAvatar'
  | 'uploadEventCover'
  | 'listEventsByBBox'
  | 'listMapViewport'
  | 'listProposalCandidates'
  | 'getEventsByIds'
> &
  IBugsProvider) = {
  async listEvents(filters: Record<string, unknown> = {}) {
    const { limit, creatorId, includePast, timeScope, selectMode, nameQuery, bbox } = filters as {
      limit?: number;
      creatorId?: string;
      includePast?: boolean;
      timeScope?: EventTimeScope;
      /** `full` embeds media[] + description; default `card` for public feeds. */
      selectMode?: 'card' | 'full';
      /** Tokenized `ilike` on title + description (Quoi text search). */
      nameQuery?: string;
      bbox?: { ne: [number, number]; sw: [number, number] };
    };
    const appliedLimit = typeof limit === 'number' ? limit : 200;
    const nowIso = new Date().toISOString();
    const resolvedScope: EventTimeScope = timeScope ?? (includePast ? 'all' : 'ongoing');
    // Creator "my events" keeps full payload; public discovery lists use card-lite.
    const select =
      selectMode === 'full' || creatorId ? EVENT_FULL_SELECT : EVENT_CARD_SELECT;

    let query = supabase
      .from('events')
      // Cast avoids TS2589 on conditional select string unions.
      .select(select as string)
      .order('boosted_until', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });

    query = query.limit(appliedLimit);
    if (creatorId) {
      query = query.eq('creator_id', creatorId);
    } else {
      query = query.eq('status', 'published').eq('visibility', 'public');
      query = applyPublicTimeScope(query, resolvedScope, nowIso);
    }

    if (typeof nameQuery === 'string' && nameQuery.trim()) {
      const orGroups = nameQueryOrFilters(nameQuery);
      // `.or()` appends query params, so successive calls AND the groups.
      // There is no `.and()` on this PostgREST client (runtime TypeError).
      for (const group of orGroups) {
        query = query.or(group);
      }
    }

    if (bbox?.ne && bbox?.sw) {
      const minLon = Math.min(bbox.ne[0], bbox.sw[0]);
      const maxLon = Math.max(bbox.ne[0], bbox.sw[0]);
      const minLat = Math.min(bbox.ne[1], bbox.sw[1]);
      const maxLat = Math.max(bbox.ne[1], bbox.sw[1]);
      query = query
        .gte('longitude', minLon)
        .lte('longitude', maxLon)
        .gte('latitude', minLat)
        .lte('latitude', maxLat);
    }

    const { data, error } = await query;
    if (error) throw formatSupabaseError(error, 'listEvents');
    return (data || []) as unknown as EventWithCreator[];
  },

  async getEventById(id: string) {
    return withRetry(async () => {
      const { data, error } = await supabase
        .from('events')
        .select(EVENT_FULL_SELECT)
        .eq('id', id)
        .maybeSingle();
      if (error) throw formatSupabaseError(error, 'getEventById');
      return data ? (data as unknown as EventWithCreator) : null;
    });
  },

  async getEventsByIds(ids: string[]) {
    const cleanedIds = Array.from(new Set((ids || []).filter(Boolean)));
    if (!cleanedIds.length) return [];

    const { data, error } = await supabase
      .rpc('get_events_by_ids', { ids: cleanedIds })
      // Lists and map fallbacks only need the card payload. Loading media and
      // detail-only fields for dozens of IDs can approach PostgREST's timeout.
      // Event detail still uses getEventById with EVENT_FULL_SELECT.
      .select(EVENT_CARD_SELECT);

    if (!error) {
      return (data || []) as unknown as EventWithCreator[];
    }

    if (isMissingFunctionError(error)) {
      console.warn('getEventsByIds RPC unavailable; returning no events to avoid bypassing server visibility rules', error);
      return [];
    }

    throw formatSupabaseError(error, 'getEventsByIds');
  },

  async listEventsByBBox(params: {
    ne: [number, number];
    sw: [number, number];
    limit?: number;
    includePast?: boolean;
    timeScope?: EventTimeScope;
  }) {
    const { ne, sw, limit = 300, includePast = false, timeScope } = params || {};
    const resolvedScope: EventTimeScope = timeScope ?? (includePast ? 'all' : 'ongoing');
    const nowIso = new Date().toISOString();
    const minLon = Math.min(ne?.[0] ?? 0, sw?.[0] ?? 0);
    const maxLon = Math.max(ne?.[0] ?? 0, sw?.[0] ?? 0);
    const minLat = Math.min(ne?.[1] ?? 0, sw?.[1] ?? 0);
    const maxLat = Math.max(ne?.[1] ?? 0, sw?.[1] ?? 0);

    let query = supabase
      .from('events')
      .select(EVENT_LIGHT_SELECT)
      .gte('longitude', minLon)
      .lte('longitude', maxLon)
      .gte('latitude', minLat)
      .lte('latitude', maxLat)
      .eq('status', 'published')
      .eq('visibility', 'public')
      // Exclude the (0,0) "unknown location" sentinel: such events stay visible in the
      // admin console for correction/rejection but must not surface on the map.
      .or('latitude.neq.0,longitude.neq.0');

    query = applyPublicTimeScope(query, resolvedScope, nowIso);

    if (resolvedScope === 'upcoming') {
      query = query.order('starts_at', { ascending: true });
    } else if (resolvedScope === 'current' || resolvedScope === 'ongoing') {
      query = query.order('starts_at', { ascending: false });
    }

    const { data, error } = await query.limit(limit);
    if (error) throw formatSupabaseError(error, 'listEventsByBBox');

    const now = Date.now();
    const events = ((data || []) as any[])
      .map((row) => ({
        id: String(row.id),
        latitude: Number(row.latitude),
        longitude: Number(row.longitude),
        icon: resolveEventMarkerIcon(row.category_meta),
        boostedUntil: row.boosted_until ? String(row.boosted_until) : null,
      }))
      .sort((a, b) => {
        const aBoost = a.boostedUntil && new Date(a.boostedUntil).getTime() > now ? 1 : 0;
        const bBoost = b.boostedUntil && new Date(b.boostedUntil).getTime() > now ? 1 : 0;
        return bBoost - aBoost;
      }) as { id: string; latitude: number; longitude: number; icon?: string; boostedUntil?: string | null }[];
    const features =
      events
        .filter(
          (e) =>
            typeof e.longitude === 'number' &&
            typeof e.latitude === 'number' &&
            !(e.latitude === 0 && e.longitude === 0),
        )
        .map((e) => {
          const icon = typeof e.icon === 'string' && e.icon.trim().length > 0 ? e.icon : 'category-marker-default';
          return {
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: [e.longitude as number, e.latitude as number],
            },
            properties: {
              id: e.id,
              icon,
            },
          };
        }) || [];

    return {
      type: 'FeatureCollection',
      features,
    } as FeatureCollection;
  },

  async listMapViewport(params: {
    ne: [number, number];
    sw: [number, number];
    limit?: number;
    timeScope?: EventTimeScope;
    mergeUpcoming?: boolean;
    signal?: AbortSignal;
  }) {
    const {
      ne,
      sw,
      limit = 1500,
      timeScope = 'current',
      mergeUpcoming = false,
      signal,
    } = params || {};
    const minLon = Math.min(ne?.[0] ?? 0, sw?.[0] ?? 0);
    const maxLon = Math.max(ne?.[0] ?? 0, sw?.[0] ?? 0);
    const minLat = Math.min(ne?.[1] ?? 0, sw?.[1] ?? 0);
    const maxLat = Math.max(ne?.[1] ?? 0, sw?.[1] ?? 0);

    if (signal?.aborted) {
      throw Object.assign(new Error('list_map_viewport client timeout'), { code: '57014' });
    }

    const rpc = supabase.rpc('list_map_viewport', {
      p_min_lon: minLon,
      p_min_lat: minLat,
      p_max_lon: maxLon,
      p_max_lat: maxLat,
      p_time_scope: timeScope,
      p_limit: limit,
      p_merge_upcoming: mergeUpcoming,
    });
    const { data, error } = await (signal ? rpc.abortSignal(signal) : rpc);

    if (error) {
      const aborted =
        signal?.aborted ||
        String((error as { name?: string }).name || '').toLowerCase() === 'aborterror' ||
        String((error as { message?: string }).message || '').toLowerCase().includes('abort');
      if (aborted) {
        throw Object.assign(new Error('list_map_viewport client timeout'), { code: '57014' });
      }
      if (isMissingFunctionError(error)) {
        throw Object.assign(formatSupabaseError(error, 'listMapViewport'), { code: 'PGRST202' });
      }
      throw formatSupabaseError(error, 'listMapViewport');
    }

    const now = Date.now();
    const rows = await withDurationBuckets((data || []) as Record<string, unknown>[], signal);
    const events = rows.map((row) => mapViewportRowToEvent(row));

    const features = events
      .filter(
        (e) =>
          typeof e.longitude === 'number' &&
          typeof e.latitude === 'number' &&
          !(e.latitude === 0 && e.longitude === 0),
      )
      .sort((a, b) => {
        const aBoost = a.boosted_until && new Date(a.boosted_until).getTime() > now ? 1 : 0;
        const bBoost = b.boosted_until && new Date(b.boosted_until).getTime() > now ? 1 : 0;
        return bBoost - aBoost;
      })
      .map((e) => {
        const icon = resolveEventMarkerIcon(
          (e as EventWithCreator & { category_meta?: unknown }).category_meta,
        );
        return {
          type: 'Feature' as const,
          geometry: {
            type: 'Point' as const,
            coordinates: [e.longitude as number, e.latitude as number],
          },
          properties: {
            id: e.id,
            icon: icon || 'category-marker-default',
          },
        };
      });

    return {
      events,
      featureCollection: {
        type: 'FeatureCollection',
        features,
      } as FeatureCollection,
    };
  },

  async listProposalCandidates(params: {
    latitude: number;
    longitude: number;
    radiusKm: number;
    windowStart: string;
    windowEnd: string;
    categoryIds?: string[];
    excludeIds?: string[];
    limit?: number;
  }) {
    const { data, error } = await supabase.rpc('list_proposal_candidates', {
      p_lat: params.latitude,
      p_lon: params.longitude,
      p_radius_km: params.radiusKm,
      p_window_start: params.windowStart,
      p_window_end: params.windowEnd,
      p_categories: params.categoryIds?.length ? params.categoryIds : null,
      p_exclude_ids: params.excludeIds?.length ? params.excludeIds : null,
      p_limit: params.limit,
    });

    if (error) {
      if (isMissingFunctionError(error)) {
        throw Object.assign(formatSupabaseError(error, 'listProposalCandidates'), { code: 'PGRST202' });
      }
      throw formatSupabaseError(error, 'listProposalCandidates');
    }

    const rows = await withDurationBuckets((data || []) as Record<string, unknown>[]);
    return rows.map((row) => mapViewportRowToEvent(row));
  },

  async createEvent(payload: Partial<Event>) {
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user?.id) {
      throw new Error('[createEvent] Session expirée. Reconnectez-vous avant de créer un événement.');
    }

    const eventId = payload.id || generateUuid();
    const shouldGenerateQr = payload.status === 'published' && !payload.qr_token;
    const normalizedPayload = {
      ...payload,
      id: eventId,
      creator_id: authData.user.id,
      status: payload.status ?? 'pending',
      qr_token: shouldGenerateQr ? generateEventQrToken() : payload.qr_token ?? null,
      qr_generated_at: shouldGenerateQr ? new Date().toISOString() : payload.qr_generated_at ?? null,
    };
    const { error } = await supabase
      .from('events')
      .insert(normalizedPayload as any);
    if (error) throw formatSupabaseError(error, 'createEvent');
    return normalizedPayload as Event;
  },

  async updateEvent(id: string, payload: Partial<Event>) {
    const { data, error } = await supabase
      .from('events')
      .update(payload as any)
      .eq('id', id)
      .select()
      .maybeSingle();
    if (error) throw formatSupabaseError(error, 'updateEvent');
    // Si RLS bloque le retour de la ligne, on ne jette pas d'erreur : on renvoie le payload enrichi
    return (data as EventWithCreator) || ({ id, ...payload } as any);
  },

  async setEventMedia(eventId: string, medias: { id?: string; url: string; order?: number }[]) {
    const { data: existing, error: fetchError } = await supabase
      .from('event_media')
      .select('id, url')
      .eq('event_id', eventId);
    if (fetchError) throw formatSupabaseError(fetchError, 'setEventMedia');

    const finalMedias = (medias || [])
      .filter((m) => m && typeof m.url === 'string' && m.url.trim().length > 0)
      .slice(0, 3)
      .map((m, idx) => ({
        id: m.id,
        url: m.url,
        order: typeof m.order === 'number' ? m.order : idx,
      }));
    const newIds = new Set(finalMedias.filter((m) => !!m.id).map((m) => m.id as string));
    const existingList = (existing || []) as { id: string; url: string }[];
    const idsToRemove = existingList.filter((e) => !newIds.has(e.id)).map((e) => e.id);

    if (idsToRemove.length > 0) {
      const { error: delByIdError } = await supabase
        .from('event_media')
        .delete()
        .in('id', idsToRemove);
      if (delByIdError) {
        if (isRlsError(delByIdError)) {
          throw new Error(
            `[setEventMedia-delete-by-id] Permission refusée sur event_media. Vérifie les policies RLS d'écriture (insert/update/delete) pour le créateur de l'événement.`
          );
        }
        throw formatSupabaseError(delByIdError, 'setEventMedia-delete-by-id');
      }
    } else if (finalMedias.length === 0) {
      // purge tout si aucune media active
      const { error: purgeError } = await supabase.from('event_media').delete().eq('event_id', eventId);
      if (purgeError) {
        if (isRlsError(purgeError)) {
          throw new Error(
            `[setEventMedia-purge-all] Permission refusée sur event_media. Vérifie les policies RLS d'écriture (insert/update/delete) pour le créateur de l'événement.`
          );
        }
        throw formatSupabaseError(purgeError, 'setEventMedia-purge-all');
      }
    }

    if (finalMedias.length === 0) {
      return;
    }

    const existingToUpdate = finalMedias.filter((m) => m.id);
    const newToInsert = finalMedias.filter((m) => !m.id).map((m) => ({
      event_id: eventId,
      url: m.url,
      type: 'image',
      order: m.order ?? 0,
      position: m.order ?? 0,
    }));

    if (existingToUpdate.length > 0) {
      const { error: updateError } = await supabase
        .from('event_media')
        .upsert(
          existingToUpdate.map((m) => ({
            id: m.id,
            event_id: eventId,
            url: m.url,
            type: 'image',
            order: m.order ?? 0,
            position: m.order ?? 0,
          })) as any,
          { onConflict: 'id' }
        );
      if (updateError) {
        if (isRlsError(updateError)) {
          throw new Error(
            `[setEventMedia-upsert-existing] Permission refusée sur event_media. Vérifie les policies RLS d'écriture (insert/update/delete) pour le créateur de l'événement.`
          );
        }
        throw formatSupabaseError(updateError, 'setEventMedia-upsert-existing');
      }
    }

    if (newToInsert.length > 0) {
      const { error: insertError } = await supabase.from('event_media').insert(newToInsert as any);
      if (insertError) {
        if (isRlsError(insertError)) {
          throw new Error(
            `[setEventMedia] Permission refusée sur event_media. Vérifie les policies RLS d'écriture (insert/update/delete) pour le créateur de l'événement.`
          );
        }
        throw formatSupabaseError(insertError, 'setEventMedia');
      }
    }
    // Fin : pas de vérification supplémentaire, on s'appuie sur les IDs et l'ordre fournis.
  },

  async deleteEvent(id: string) {
    const { error } = await supabase.from('events').delete().eq('id', id);
    if (error) throw formatSupabaseError(error, 'deleteEvent');
    return true;
  },

  async listComments(eventId: string) {
    const { data, error } = await supabase
      .from('event_comments')
      .select(
        `
          *,
          author:profiles!event_comments_author_id_fkey(*)
        `,
      )
      .eq('event_id', eventId)
      .order('created_at', { ascending: false });
    if (error) throw formatSupabaseError(error, 'listComments');
    return (data || []) as CommentWithAuthor[];
  },

  async createComment(payload: {
    memory?: boolean;
    mentions?: Mention[];
    eventId: string;
    authorId: string;
    message: string;
    rating?: number | null;
    parentCommentId?: string | null;
  }) {
    const message = sanitizeUgcText(String(payload.message ?? ''), UGC_LIMITS.comment);
    if (!message) throw formatSupabaseError('Message vide', 'createComment');
    const insertPayload = {
      event_id: payload.eventId,
      author_id: payload.authorId,
      ...mentionPayload(payload.message, payload.mentions),
      ...(payload.memory ? { is_memory: true } : {}),
      message,
      rating: payload.rating ?? null,
      parent_comment_id: payload.parentCommentId ?? null,
    } as any;

    const { error: insertError } = await supabase
      .from('event_comments')
      .insert(insertPayload);

    if (insertError) throw formatSupabaseError(insertError, 'createComment');

    // Best effort: if SELECT/RLS on joined tables blocks this read, keep the insert successful.
    const { data, error } = await supabase
      .from('event_comments')
      .select(
        `
          *,
          author:profiles!event_comments_author_id_fkey(*)
        `,
      )
      .eq('event_id', payload.eventId)
      .eq('author_id', payload.authorId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.warn('[createComment] insert ok, fallback local row because select failed', error);
      const nowIso = new Date().toISOString();
      return {
        id: `local-${Date.now()}`,
        event_id: payload.eventId,
        author_id: payload.authorId,
        parent_comment_id: payload.parentCommentId ?? null,
        ...mentionPayload(payload.message, payload.mentions),
        message,
        rating: payload.rating ?? null,
        created_at: nowIso,
        updated_at: nowIso,
        author: null,
      } as unknown as CommentWithAuthor;
    }

    if (!data) {
      const nowIso = new Date().toISOString();
      return {
        id: `local-${Date.now()}`,
        event_id: payload.eventId,
        author_id: payload.authorId,
        parent_comment_id: payload.parentCommentId ?? null,
        ...mentionPayload(payload.message, payload.mentions),
        message,
        rating: payload.rating ?? null,
        created_at: nowIso,
        updated_at: nowIso,
        author: null,
      } as unknown as CommentWithAuthor;
    }

    return data as CommentWithAuthor;
  },

  async updateComment(id: string, message: string, mentions?: Mention[]) {
    const userId = await getAuthedUserId('updateComment');
    const trimmed = sanitizeUgcText(message, UGC_LIMITS.comment);
    if (!trimmed) throw formatSupabaseError('Message vide', 'updateComment');
    const { data, error } = await supabase
      .from('event_comments')
      .update({
        message: trimmed,
        ...(mentions?.length === 0 ? { mentions: [] } : mentionPayload(message, mentions)),
        updated_at: new Date().toISOString(),
      } as any)
      .eq('id', id)
      .eq('author_id', userId)
      .select(
        `
          *,
          author:profiles!event_comments_author_id_fkey(*)
        `,
      )
      .maybeSingle();
    if (error) throw formatSupabaseError(error, 'updateComment');
    return (data || null) as CommentWithAuthor | null;
  },

  async deleteComment(id: string) {
    const { error } = await supabase.from('event_comments').delete().eq('id', id);
    if (error) throw formatSupabaseError(error, 'deleteComment');
    return true;
  },

  async reportEvent(eventId: string, payload: { reason: string; severity?: string; details?: string }) {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError) throw formatSupabaseError(userError, 'reportEvent-auth');
    const reporterId = userData.user?.id;
    if (!reporterId) throw formatSupabaseError('Utilisateur non authentifié', 'reportEvent-auth');

    const { error } = await supabase.from('reports').insert({
      target_type: 'event',
      target_id: eventId,
      reporter_id: reporterId,
      reason: sanitizeUgcText(payload.reason, UGC_LIMITS.reportReason),
      severity: payload.severity || 'minor',
    } as any);
    if (error) throw formatSupabaseError(error, 'reportEvent');
    return true;
  },

  async reportComment(commentId: string, payload: { reason: string; severity?: string; details?: string }) {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError) throw formatSupabaseError(userError, 'reportComment-auth');
    const reporterId = userData.user?.id;
    if (!reporterId) throw formatSupabaseError('Utilisateur non authentifié', 'reportComment-auth');

    const { error } = await supabase.from('reports').insert({
      target_type: 'comment',
      target_id: commentId,
      reporter_id: reporterId,
      reason: sanitizeUgcText(payload.reason, UGC_LIMITS.reportReason),
      severity: payload.severity || 'minor',
    } as any);
    if (error) throw formatSupabaseError(error, 'reportComment');
    return true;
  },

  async reportProfile(profileId: string, payload: { reason: string; severity?: string; details?: string }) {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError) throw formatSupabaseError(userError, 'reportProfile-auth');
    const reporterId = userData.user?.id;
    const { error } = await supabase.from('reports').insert({
      target_type: 'user',
      target_id: profileId,
      reporter_id: reporterId,
      reason: sanitizeUgcText(payload.reason, UGC_LIMITS.reportReason),
      severity: payload.severity || 'minor',
    } as any);
    if (error) throw formatSupabaseError(error, 'reportProfile');
    return true;
  },

  async reportMedia(mediaId: string, payload: { reason: string; severity?: string; details?: string }) {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError) throw formatSupabaseError(userError, 'reportMedia-auth');
    const reporterId = userData.user?.id;
    const { error } = await supabase.from('reports').insert({
      target_type: 'media',
      target_id: mediaId,
      reporter_id: reporterId,
      reason: sanitizeUgcText(payload.reason, UGC_LIMITS.reportReason),
      severity: payload.severity || 'minor',
    } as any);
    if (error) throw formatSupabaseError(error, 'reportMedia');
    return true;
  },

  async getProfile(userId: string) {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (error) throw formatSupabaseError(error, 'getProfile');
    return data ? (data as Profile) : null;
  },

  async updateProfile(userId: string, payload: Partial<Omit<Profile, 'id' | 'created_at' | 'updated_at'>>) {
    const sanitized = { ...payload } as Record<string, unknown>;
    if (typeof sanitized.display_name === 'string') {
      sanitized.display_name = sanitizeUgcText(sanitized.display_name, UGC_LIMITS.displayName);
    }
    if (typeof sanitized.bio === 'string') {
      sanitized.bio = sanitizeUgcText(sanitized.bio, UGC_LIMITS.bio);
    }
    const { data, error } = await (supabase.from('profiles') as any)
      .update(sanitized as any)
      .eq('id', userId)
      .select()
      .maybeSingle();
    if (error) throw formatSupabaseError(error, 'updateProfile');
    return data ? (data as Profile) : null;
  },

  async earnLumo(_payload: { amount?: number; reason?: string; item_type?: string; item_id?: string }) {
    // Credits are minted only via credit_lumo_by_rule (service_role) after validated triggers.
    throw new Error('[earnLumo] CLIENT_EARN_FORBIDDEN');
  },

  async spendLumo(payload: { amount: number; reason?: string; item_type?: string; item_id?: string }) {
    const { data, error } = await (supabase.rpc as any)('spend_lumo', {
      p_amount: payload.amount,
      p_item_type: payload.item_type ?? payload.reason ?? 'spend',
      p_item_id: payload.item_id ?? null,
      p_metadata: {},
    } as any);
    if (error) throw formatSupabaseError(error, 'spendLumo');
    return data;
  },

  async submitBug(payload: {
    category: string;
    severity: string;
    page?: string;
    description: string;
    reporterId?: string;
    attachment?: { uri: string; mimeType?: string; fileName?: string | null } | null;
  }) {
    const userId = await getAuthedUserId('submitBug');
    const page = normalizeBugReportPage(payload.page);
    let attachmentPath: string | null = null;
    let attachmentMimeType: string | null = null;
    let attachmentName: string | null = null;

    if (payload.attachment?.uri) {
      const ext = inferBugAttachmentExt(
        payload.attachment.uri,
        payload.attachment.mimeType,
        payload.attachment.fileName,
      );
      const contentType = inferBugAttachmentContentType(ext, payload.attachment.mimeType);
      attachmentPath = `${userId}/${generateUuid()}.${ext}`;
      attachmentMimeType = contentType;
      attachmentName = payload.attachment.fileName || `evidence.${ext}`;

      const response = await fetch(payload.attachment.uri);
      const arrayBuffer = await response.arrayBuffer();
      const { error: uploadError } = await supabase.storage
        .from(BUG_REPORT_ATTACHMENT_BUCKET)
        .upload(attachmentPath, arrayBuffer, { contentType, upsert: false });
      if (uploadError) throw formatStorageUploadError(uploadError, 'submitBug-attachment');
    }

    const { error } = await (supabase.from('bug_reports') as any).insert({
      reporter_id: userId,
      page,
      category: payload.category,
      severity: payload.severity,
      description: sanitizeUgcText(payload.description, UGC_LIMITS.bugReportUser),
      status: 'open',
      attachment_path: attachmentPath,
      attachment_mime_type: attachmentMimeType,
      attachment_name: attachmentName,
    } as any);
    if (error) {
      if (attachmentPath) {
        await supabase.storage.from(BUG_REPORT_ATTACHMENT_BUCKET).remove([attachmentPath]);
      }
      throw formatSupabaseError(error, 'submitBug');
    }
    return true;
  },

  async toggleFavorite(eventId: string) {
    const { data, error } = await (supabase.rpc as any)('toggle_favorite', { event_id: eventId });
    if (!error) {
      if (Boolean(data)) {
        const { AnalyticsService } = await import('../services/analytics.service.js');
        AnalyticsService.track('event_favorited', { event_id: eventId });
      }
      return Boolean(data);
    }
    if (!isMissingFunctionError(error)) throw formatSupabaseError(error, 'toggleFavorite');

    // Fallback: toggle directly in favorites table.
    const userId = await getAuthedUserId('toggleFavorite');
    const { error: deleteError, count: deletedCount } = await supabase
      .from('favorites')
      .delete({ count: 'exact' })
      .eq('profile_id', userId)
      .eq('event_id', eventId);
    if (deleteError) throw formatSupabaseError(deleteError, 'toggleFavorite-delete');
    if ((deletedCount ?? 0) > 0) {
      return false; // now unfavorited
    }

    const { error: insertError } = await supabase.from('favorites').insert({
      profile_id: userId,
      event_id: eventId,
    } as any);
    if (insertError) {
      // Idempotent safety when concurrent taps race against unique constraint.
      if (isDuplicateKeyError(insertError)) return true;
      throw formatSupabaseError(insertError, 'toggleFavorite-insert');
    }
    const { AnalyticsService } = await import('../services/analytics.service.js');
    AnalyticsService.track('event_favorited', { event_id: eventId });
    return true; // now favorited
  },

  async removeFavorite(eventId: string) {
    const userId = await getAuthedUserId('removeFavorite');
    const { error } = await supabase
      .from('favorites')
      .delete()
      .eq('profile_id', userId)
      .eq('event_id', eventId);
    if (error) throw formatSupabaseError(error, 'removeFavorite');
  },

  async toggleInterest(eventId: string) {
    const { error } = await (supabase.rpc as any)('toggle_interest', { event_id: eventId });
    if (!error) return true;
    if (!isMissingFunctionError(error)) throw formatSupabaseError(error, 'toggleInterest');

    const userId = await getAuthedUserId('toggleInterest');
    const { data: existingRows, error: findError } = await supabase
      .from('event_interests')
      .select('event_id, user_id')
      .eq('user_id', userId)
      .eq('event_id', eventId)
      .limit(1);
    if (findError) throw formatSupabaseError(findError, 'toggleInterest-find');

    if (existingRows && existingRows.length > 0) {
      const { error: deleteError } = await supabase
        .from('event_interests')
        .delete()
        .eq('user_id', userId)
        .eq('event_id', eventId);
      if (deleteError) throw formatSupabaseError(deleteError, 'toggleInterest-delete');
      return true;
    }

    const { error: insertError } = await supabase.from('event_interests').insert({
      user_id: userId,
      event_id: eventId,
    } as any);
    if (insertError) throw formatSupabaseError(insertError, 'toggleInterest-insert');
    return true;
  },

  async like(eventId: string) {
    const { data, error } = await (supabase.rpc as any)('toggle_like', { event_id: eventId });
    if (!error) return Boolean(data);
    if (!isMissingFunctionError(error)) throw formatSupabaseError(error, 'like');

    // Fallback: toggle directly in event_likes table.
    const userId = await getAuthedUserId('like');
    const { error: deleteError, count: deletedCount } = await supabase
      .from('event_likes')
      .delete({ count: 'exact' })
      .eq('user_id', userId)
      .eq('event_id', eventId);
    if (deleteError) throw formatSupabaseError(deleteError, 'like-delete');
    if ((deletedCount ?? 0) > 0) {
      return false; // now unliked
    }

    const { error: insertError } = await supabase.from('event_likes').insert({
      user_id: userId,
      event_id: eventId,
    } as any);
    if (insertError) {
      if (isDuplicateKeyError(insertError)) return true;
      throw formatSupabaseError(insertError, 'like-insert');
    }
    return true; // now liked
  },

  async unlike(eventId: string) {
    const userId = await getAuthedUserId('unlike');
    const { error } = await supabase
      .from('event_likes')
      .delete()
      .eq('user_id', userId)
      .eq('event_id', eventId);
    if (error) throw formatSupabaseError(error, 'unlike');
  },

  async likeComment(commentId: string) {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError) throw formatSupabaseError(userError, 'likeComment-auth');
    const userId = userData.user?.id;
    if (!userId) throw formatSupabaseError('Utilisateur non authentifié', 'likeComment-auth');
    const { error } = await supabase.from('comment_likes').insert({
      comment_id: commentId,
      user_id: userId,
    } as any);
    if (error && String(error.code) === '23505') {
      const { error: deleteError } = await supabase
        .from('comment_likes')
        .delete()
        .eq('comment_id', commentId)
        .eq('user_id', userId);
      if (deleteError) throw formatSupabaseError(deleteError, 'likeComment');
      return true;
    }
    if (error) throw formatSupabaseError(error, 'likeComment');
    return true;
  },

  async likeMedia(mediaId: string) {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError) throw formatSupabaseError(userError, 'likeMedia-auth');
    const userId = userData.user?.id;
    if (!userId) throw formatSupabaseError('Utilisateur non authentifié', 'likeMedia-auth');
    const { error } = await supabase.from('event_media_submission_likes').insert({
      submission_id: mediaId,
      user_id: userId,
    } as any);
    if (error && String(error.code) === '23505') {
      const { error: deleteError } = await supabase
        .from('event_media_submission_likes')
        .delete()
        .eq('submission_id', mediaId)
        .eq('user_id', userId);
      if (deleteError) throw formatSupabaseError(deleteError, 'likeMedia');
      return true;
    }
    if (error) throw formatSupabaseError(error, 'likeMedia');
    return true;
  },

  async uploadAvatar(userId: string, uri: string) {
    const response = await fetch(uri);
    const arrayBuffer = await response.arrayBuffer();
    const ext = uri.split('.').pop() || 'jpg';
    const fileName = `avatar-${Date.now()}.${ext}`;
    const filePath = `avatars/${userId}/${fileName}`;
    const contentType =
      response.headers.get('content-type') ||
      (ext.toLowerCase() === 'png' ? 'image/png' : 'image/jpeg');

    const { error: uploadError } = await supabase.storage
      .from(AVATAR_BUCKET)
      .upload(filePath, arrayBuffer, { contentType, upsert: true });
    if (uploadError) throw formatStorageUploadError(uploadError, 'uploadAvatar');

    const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(filePath);
    return data.publicUrl;
  },

  async uploadEventCover(userId: string, uri: string) {
    const response = await fetch(uri);
    const arrayBuffer = await response.arrayBuffer();
    const ext = uri.split('.').pop() || 'jpg';
    const fileName = `cover-${Date.now()}.${ext}`;
    const filePath = `event-covers/${userId}/${fileName}`;
    const contentType =
      response.headers.get('content-type') ||
      (ext.toLowerCase() === 'png' ? 'image/png' : 'image/jpeg');

    const { error: uploadError } = await supabase.storage
      .from(EVENT_COVER_BUCKET)
      .upload(filePath, arrayBuffer, { contentType, upsert: true });
    if (uploadError) throw formatStorageUploadError(uploadError, 'uploadEventCover');

    const { data } = supabase.storage.from(EVENT_COVER_BUCKET).getPublicUrl(filePath);
    return data.publicUrl;
  },
};
