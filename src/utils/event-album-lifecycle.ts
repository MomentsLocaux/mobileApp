import {
  getEventLiveWindow,
  getTextScheduleLines,
  hasEventScheduleDetails,
} from './event-status';

export type EventAlbumLifecycle =
  | 'upcoming'
  | 'ongoing'
  | 'completed'
  | 'cancelled'
  | 'postponed'
  | 'unknown';

export type EventAlbumContentBlock =
  | 'official'
  | 'community_recent'
  | 'highlights'
  | 'organizer_updates'
  | 'related';

export type EventAlbumLifecycleInput = {
  starts_at?: string | null;
  ends_at?: string | null;
  operating_hours?: unknown;
  lifecycle_status?: string | null;
};

export type EventAlbumLifecycleConfig = {
  badge: string | null;
  primaryAction: 'interest' | 'capture' | 'memory' | null;
  contributionTitle: string;
  contributionDescription: string;
  contributionCta: string;
  contentOrder: readonly EventAlbumContentBlock[];
  ratingsEnabled: boolean;
  showCountdown: boolean;
  showLiveIndicator: boolean;
  showHighlights: boolean;
  preserveHistoricalContent: boolean;
};

const CONFIG: Record<EventAlbumLifecycle, EventAlbumLifecycleConfig> = {
  upcoming: {
    badge: 'À venir',
    primaryAction: 'interest',
    contributionTitle: 'Le moment approche !',
    contributionDescription:
      'Partage un aperçu, les préparatifs ou tes souvenirs des éditions précédentes.',
    contributionCta: 'Ajouter une photo',
    contentOrder: ['official', 'organizer_updates', 'community_recent'],
    ratingsEnabled: false,
    showCountdown: true,
    showLiveIndicator: false,
    showHighlights: false,
    preserveHistoricalContent: true,
  },
  ongoing: {
    badge: 'En cours',
    primaryAction: 'capture',
    contributionTitle: 'Le moment se vit maintenant !',
    contributionDescription: 'Fais vivre cet événement à travers tes photos.',
    contributionCta: 'Capturer un moment',
    contentOrder: ['community_recent', 'official', 'organizer_updates'],
    ratingsEnabled: false,
    showCountdown: false,
    showLiveIndicator: true,
    showHighlights: false,
    preserveHistoricalContent: true,
  },
  completed: {
    badge: 'Terminé',
    primaryAction: 'memory',
    contributionTitle: 'Et toi, quel est ton souvenir ?',
    contributionDescription:
      'Partage tes plus beaux moments et revivons ensemble cet événement.',
    contributionCta: 'Ajouter un souvenir',
    contentOrder: ['highlights', 'community_recent', 'official', 'organizer_updates', 'related'],
    ratingsEnabled: true,
    showCountdown: false,
    showLiveIndicator: false,
    showHighlights: true,
    preserveHistoricalContent: true,
  },
  cancelled: {
    badge: 'Annulé',
    primaryAction: null,
    contributionTitle: 'Les souvenirs restent accessibles',
    contributionDescription: 'Retrouve les contenus déjà partagés autour de cet événement.',
    contributionCta: 'Ajouter une photo',
    contentOrder: ['official', 'community_recent'],
    ratingsEnabled: false,
    showCountdown: false,
    showLiveIndicator: false,
    showHighlights: false,
    preserveHistoricalContent: true,
  },
  postponed: {
    badge: 'Reporté',
    primaryAction: 'interest',
    contributionTitle: 'Le moment est reporté',
    contributionDescription:
      'Les contenus déjà partagés restent accessibles en attendant les nouvelles dates.',
    contributionCta: 'Ajouter une photo',
    contentOrder: ['official', 'organizer_updates', 'community_recent'],
    ratingsEnabled: false,
    showCountdown: false,
    showLiveIndicator: false,
    showHighlights: false,
    preserveHistoricalContent: true,
  },
  unknown: {
    badge: null,
    primaryAction: null,
    contributionTitle: 'Partage un moment',
    contributionDescription: 'Ajoute une photo lorsque tu disposes d’un souvenir à partager.',
    contributionCta: 'Ajouter une photo',
    contentOrder: ['official', 'community_recent'],
    ratingsEnabled: false,
    showCountdown: false,
    showLiveIndicator: false,
    showHighlights: false,
    preserveHistoricalContent: true,
  },
};

const parseDate = (value?: string | null): Date | null => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export function resolveEventAlbumLifecycle(
  event: EventAlbumLifecycleInput | null | undefined,
  now: Date = new Date(),
): EventAlbumLifecycle {
  if (!event) return 'unknown';
  if (event.lifecycle_status === 'cancelled') return 'cancelled';
  if (event.lifecycle_status === 'postponed') return 'postponed';

  const startsAt = parseDate(event.starts_at);
  const endsAt = parseDate(event.ends_at);
  if (!startsAt) return 'unknown';
  if (startsAt > now) return 'upcoming';
  if (endsAt) return endsAt < now ? 'completed' : 'ongoing';

  const hasExplicitSchedule =
    hasEventScheduleDetails(event.operating_hours) ||
    getTextScheduleLines(event.operating_hours).length > 0;
  if (hasExplicitSchedule && getEventLiveWindow(event, now).isLive) return 'ongoing';

  // An absent explicit end must not be interpreted as a completed event.
  return 'unknown';
}

export function getEventAlbumLifecycleConfig(
  lifecycle: EventAlbumLifecycle,
): EventAlbumLifecycleConfig {
  return CONFIG[lifecycle];
}

export function formatEventAlbumCountdown(
  event: Pick<EventAlbumLifecycleInput, 'starts_at'>,
  now: Date = new Date(),
): string | null {
  const startsAt = parseDate(event.starts_at);
  if (!startsAt || startsAt <= now) return null;

  const startDay = new Date(startsAt.getFullYear(), startsAt.getMonth(), startsAt.getDate());
  const currentDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((startDay.getTime() - currentDay.getTime()) / 86_400_000);

  if (days === 0) return 'Aujourd’hui';
  if (days === 1) return 'Demain';
  return `J−${days}`;
}
