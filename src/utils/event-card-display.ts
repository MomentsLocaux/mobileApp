import type { EventWithCreator } from '@/types/database';
import { formatEventTagLabel, isOperationalEventTag } from '../constants/discovery-tags';
import { formatEventCardRangeLine, getEventCardSchedule, getEventCardCity } from './event-card-meta';

export type EventTemporalState = 'upcoming' | 'live' | 'past' | 'cancelled';

export type EventAccessLabel =
  | 'Entrée libre'
  | 'Réservation requise'
  | 'Places limitées'
  | 'Sur inscription'
  | 'Complet'
  | 'Annulé'
  | 'Infos accès à confirmer';

export type HumanizedDate = {
  headline: string | null;
  startLine: string;
  endLine: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
};

const capitalize = (value: string) => (value ? value.charAt(0).toUpperCase() + value.slice(1) : value);

const parseDate = (value?: string | null): Date | null => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

const diffDays = (from: Date, to: Date) =>
  Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86_400_000);

const formatShortDate = (date: Date) =>
  capitalize(
    date.toLocaleDateString('fr-FR', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  );

const formatTime = (date: Date) =>
  date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

export function getEventTemporalState(event: Pick<EventWithCreator, 'starts_at' | 'ends_at' | 'status'>): EventTemporalState {
  if (event.status === 'refused' || event.status === 'archived') return 'cancelled';

  const now = new Date();
  const start = parseDate(event.starts_at);
  const end = parseDate(event.ends_at);

  if (end && end < now) return 'past';
  if (start && end && start <= now && end >= now) return 'live';
  if (start && start > now) return 'upcoming';
  if (start && start <= now && !end) return 'live';
  return 'upcoming';
}

export function getHumanizedDate(
  event: Pick<EventWithCreator, 'starts_at' | 'ends_at'>,
  options?: { includeTime?: boolean },
): HumanizedDate {
  const start = parseDate(event.starts_at);
  const end = parseDate(event.ends_at);
  const now = new Date();
  const includeTime = options?.includeTime !== false;

  let headline: string | null = null;
  if (start) {
    const days = diffDays(now, start);
    if (days === 0) headline = 'Aujourd\'hui';
    else if (days === 1) headline = 'Demain';
    else if (days >= 2 && days <= 6) headline = `Dans ${days} jours`;
    else if (days >= 7 && days <= 13) headline = 'Cette semaine';
    else {
      const day = now.getDay();
      const daysUntilSaturday = day === 6 ? 0 : day === 0 ? 6 : 6 - day;
      const thisWeekend = new Date(now);
      thisWeekend.setDate(now.getDate() + daysUntilSaturday);
      const weekendEnd = new Date(thisWeekend);
      weekendEnd.setDate(thisWeekend.getDate() + 1);
      if (start >= thisWeekend && start <= weekendEnd) headline = 'Ce week-end';
    }
  }

  const schedule = getEventCardSchedule(event, 'compact');
  const rangeLine = formatEventCardRangeLine(event, 'compact', { includeTime });

  return {
    headline,
    startLine: rangeLine,
    endLine: schedule.end,
    startDate: start ? formatShortDate(start) : 'Date à confirmer',
    startTime: start ? formatTime(start) : '--:--',
    endDate: end ? formatShortDate(end) : 'Fin non précisée',
    endTime: end ? formatTime(end) : '--:--',
  };
}

export const UNKNOWN_PRICE_LABEL = 'Tarif non renseigné';

export function getEventPriceLabel(event: Pick<EventWithCreator, 'is_free' | 'price'>): string {
  if (typeof event.price === 'number' && Number.isFinite(event.price) && event.price > 0) {
    const formatted = event.price % 1 === 0 ? String(event.price) : event.price.toFixed(2).replace('.', ',');
    return `À partir de ${formatted} €`;
  }
  if (event.is_free) return 'Gratuit';
  return UNKNOWN_PRICE_LABEL;
}

/** Hide empty/placeholder price badges that hurt social proof on cards. */
export function isMeaningfulPriceLabel(label: string): boolean {
  return label !== UNKNOWN_PRICE_LABEL;
}

/** Hide empty/placeholder access badges. "Entrée libre" is the no-data fallback, not a verified fact. */
export function isMeaningfulAccessLabel(label: string): boolean {
  return label !== 'Infos accès à confirmer' && label !== 'Entrée libre';
}

/** Minimum view count before showing the eye badge on event cards. */
export const MIN_VIEWS_BADGE_THRESHOLD = 5;

export function getEventAccessLabel(
  event: Pick<
    EventWithCreator,
    'registration_required' | 'max_participants' | 'external_url' | 'status' | 'likes_count' | 'checkins_count'
  >
): EventAccessLabel {
  if (event.status === 'refused' || event.status === 'archived') return 'Annulé';

  // MVP: likes = interest signal; checkins only matter when populated (check-in flag on).
  const participants = (event.likes_count || 0) + (event.checkins_count || 0);
  if (event.max_participants && participants >= event.max_participants) return 'Complet';
  if (event.registration_required) return 'Réservation requise';
  if (event.external_url) return 'Sur inscription';
  if (event.max_participants) return 'Places limitées';
  return 'Entrée libre';
}

export const INSCRIPTION_REQUIRED_LABEL = 'Requise';
export const INSCRIPTION_CHECK_SITE_LABEL = 'Vérifier sur le site';

/**
 * `registration_required = false` is the column default and the ingest fallback
 * when no obligation was detected. It is not a confirmed "not required".
 * Only an explicit true is shown as required. Otherwise send people to the
 * organizer site, or omit the row.
 */
export function inscriptionPracticalRow(
  registrationRequired: boolean | null | undefined,
  externalUrl?: string | null,
): { value: string; opensSite: boolean } | null {
  if (registrationRequired === true) {
    return { value: INSCRIPTION_REQUIRED_LABEL, opensSite: false };
  }
  if (externalUrl?.trim()) {
    return { value: INSCRIPTION_CHECK_SITE_LABEL, opensSite: true };
  }
  return null;
}

export function isEventVerified(event: Pick<EventWithCreator, 'status'>): boolean {
  return event.status === 'published';
}

export function socialProofFirstName(displayName?: string | null): string {
  const trimmed = (displayName || '').trim();
  if (!trimmed || /^membre$/i.test(trimmed)) return 'un suivi';
  return trimmed.split(/\s+/)[0] || 'un suivi';
}

export function getEventEchoesLabel(commentsCount?: number | null): string | null {
  const count = Number.isFinite(commentsCount) ? Number(commentsCount) : 0;
  if (count < 1) return null;
  return `${count} écho${count > 1 ? 's' : ''}`;
}

/** Empty-state copy when nobody has liked yet. */
export const EVENT_SOCIAL_PROOF_FIRST_LIKE = 'Soyez le premier à aimer';

export function getEventSocialProofLabel(options: {
  likesCount?: number | null;
  isLiked?: boolean;
  followedNames?: (string | null | undefined)[];
}): string {
  const likes = Number.isFinite(options.likesCount) ? Number(options.likesCount) : 0;
  const effectiveLikes = options.isLiked ? Math.max(likes, 1) : likes;
  if (effectiveLikes <= 0) return EVENT_SOCIAL_PROOF_FIRST_LIKE;

  const followedNames = (options.followedNames ?? [])
    .map((name) => socialProofFirstName(name))
    .filter(Boolean);
  if (followedNames.length === 1) return `Aimé par ${followedNames[0]}`;
  if (followedNames.length > 1) {
    const others = followedNames.length - 1;
    return `${followedNames[0]} et ${others} ami${others > 1 ? 's' : ''}`;
  }

  return `${effectiveLikes} personne${effectiveLikes > 1 ? 's' : ''} aime${effectiveLikes > 1 ? 'nt' : ''}`;
}

export function getEventDescriptionPreview(description?: string | null, maxLength = 140): string | null {
  if (!description?.trim() || maxLength <= 0) return null;
  const normalized = description.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trim()}…`;
}

const CARD_HIDDEN_TAG_RE =
  /^(#?)(datatourisme(_api)?|data_tourisme(_api)?|openagenda(_api|_ods)?(_\d+)?|vide_greniers(_org)?|mosl_offices_tourisme|fetes_foraines_festimap|festimap_festivals|tourism_system_[a-z0-9_]+|regional_[a-z0-9_]+|iris_etourisme_[a-z0-9_]+|\d+)$/i;

const TAG_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type EventTagTaxonomyLookup = Record<
  string,
  { slug?: string | null; label?: string | null }
>;

export function isIngestProvenanceTag(tag: string): boolean {
  return CARD_HIDDEN_TAG_RE.test(tag.trim());
}

export function isInternalTagId(tag: string): boolean {
  return TAG_UUID_RE.test(tag.trim());
}

export function isHiddenDiscoveryTag(tag: string): boolean {
  const trimmed = tag.trim();
  return (
    !trimmed ||
    isOperationalEventTag(trimmed) ||
    isIngestProvenanceTag(trimmed) ||
    isInternalTagId(trimmed)
  );
}

function canonicalizeEventTag(tag: string, taxonomy?: EventTagTaxonomyLookup): string {
  const trimmed = tag.replace(/^#+/, '').trim();
  if (!trimmed) return '';
  const slug = taxonomy?.[trimmed]?.slug?.trim();
  return slug || trimmed;
}

export function getEventContextTags(
  event: Pick<EventWithCreator, 'tags' | 'ambiance'>,
  taxonomy?: EventTagTaxonomyLookup,
): string[] {
  const tags = (Array.isArray(event.tags) ? event.tags : [])
    .filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0)
    .map((tag) => canonicalizeEventTag(tag, taxonomy))
    .filter((tag) => Boolean(tag) && !isHiddenDiscoveryTag(tag))
    .slice(0, 2);

  if (!tags.length && event.ambiance?.trim()) {
    const ambiance = canonicalizeEventTag(event.ambiance, taxonomy);
    if (ambiance && !isHiddenDiscoveryTag(ambiance)) {
      tags.push(ambiance);
    }
  }

  return tags;
}

/** User-facing tags for detail / cards — strips scraper provenance slugs and unresolved ids. */
export function getVisibleEventTags(
  tags?: string[] | null,
  taxonomy?: EventTagTaxonomyLookup,
): string[] {
  if (!Array.isArray(tags) || tags.length === 0) return [];
  return tags
    .filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0)
    .map((tag) => canonicalizeEventTag(tag, taxonomy))
    .filter((tag) => Boolean(tag) && !isHiddenDiscoveryTag(tag));
}

export function formatResolvedEventTagLabel(
  tag: string,
  taxonomy?: EventTagTaxonomyLookup,
): string {
  const mapped = taxonomy?.[tag]?.label?.trim();
  return formatEventTagLabel(tag, mapped ? { [tag]: mapped } : undefined);
}

export function formatDistanceLabel(distanceKm?: number | null, distanceLabel?: string | null): string | null {
  if (distanceLabel?.trim()) return distanceLabel;
  if (typeof distanceKm === 'number' && Number.isFinite(distanceKm)) {
    if (distanceKm < 0.1) return `${Math.round(distanceKm * 1000)} m de toi`;
    if (distanceKm < 1) return `${Math.round(distanceKm * 1000)} m de toi`;
    return `${distanceKm.toFixed(1)} km de toi`;
  }
  return null;
}

export function getEventLocationLabel(event: Pick<EventWithCreator, 'city' | 'venue_name' | 'address'>): string {
  return getEventCardCity(event);
}

/** Stable key so a cover, a gallery row and a contribution of the same file count once. */
export function imageIdentity(url: string): string {
  const withoutDecorations = url.trim().split('#')[0].split('?')[0].toLowerCase();
  return withoutDecorations
    .replace('/storage/v1/render/image/public/', '/storage/v1/object/public/')
    .replace(/\/storage\/v1\/object\/sign\/[^/]+\//, '/storage/v1/object/public/');
}

export function uniqueImageUrls(urls: (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of urls) {
    if (typeof value !== 'string') continue;
    const trimmed = value.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (lower === 'null' || lower === 'undefined' || lower === 'none') continue;
    const key = imageIdentity(trimmed);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export function getEventImageUrls(event: Pick<EventWithCreator, 'cover_url' | 'media'>): string[] {
  return uniqueImageUrls([
    event.cover_url,
    ...((event.media || []).map((media) => media.url)),
  ]).slice(0, 4);
}

export function getEventPrefetchUrls(
  event: Pick<EventWithCreator, 'cover_url' | 'media'> | null | undefined,
  options?: { includeGallery?: boolean },
): string[] {
  if (!event) return [];
  const urls = getEventImageUrls(event);
  if (options?.includeGallery) return urls;
  const cover = urls[0];
  return cover ? [cover] : [];
}

/** Decode cap for list covers. Same URI as the fiche — ADR 010 law 3. */
export const EVENT_LIST_COVER_DECODE_PX = 400;

export type EventCoverVariant = 'list' | 'detail';

export type EventCoverImageSource = {
  uri: string;
  cacheKey: string;
  width?: number;
  height?: number;
};

export function getEventCoverImageSource(
  uri: string,
  variant: EventCoverVariant = 'detail',
): EventCoverImageSource {
  if (variant === 'list') {
    return {
      uri,
      cacheKey: uri,
      width: EVENT_LIST_COVER_DECODE_PX,
      height: EVENT_LIST_COVER_DECODE_PX,
    };
  }
  return { uri, cacheKey: uri };
}
