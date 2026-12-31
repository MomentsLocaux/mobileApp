import {
  WEBSITE_CANONICAL_ORIGIN,
  WEBSITE_DOWNLOAD_PATH,
  WEBSITE_FR_ORIGIN,
} from '../constants/website';

/** App deeplink handled by Expo Router (`app/events/[id]/index.tsx`). */
export function getEventAppLink(eventId: string): string {
  return `moments-locaux://events/${eventId}`;
}

/** Expo Router receives the original URL on both cold and warm starts. */
export function resolveSharedEventPath(path: string): string {
  if (!path.startsWith(WEBSITE_CANONICAL_ORIGIN + '/')) return path;
  const pathname = path.slice(WEBSITE_CANONICAL_ORIGIN.length).split(/[?#]/, 1)[0];
  const match = /^\/(?:fr|en)\/events\/(.*)$/.exec(pathname);
  if (!match) return path;
  const id = match[1].replace(/\/$/, '');
  // Only a public event ID belongs here. Never forward nested routes or query parameters.
  return /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) ? '/events/' + id : '/';
}

/** Public HTTPS link with a web fallback when the app is unavailable. */
export function getEventShareUrl(eventId: string): string {
  return `${WEBSITE_FR_ORIGIN}/events/${eventId}`;
}

/** Sentence plus one https link, so the destination app can turn the link into a hyperlink. */
export function getEventShareMessage(title: string, eventId: string): string {
  const label = title.trim() || 'Un moment';
  return `Je te partage « ${label} » sur Moments Locaux.\n${getEventShareUrl(eventId)}`;
}

/** Invite to the app. The url stays on its own line so it becomes the hyperlink. */
export function getAppShareMessage(shareUrl: string): string {
  return `Viens découvrir Moments Locaux avec moi.\n${shareUrl}`;
}

/** Public invite URL: waitlist / download page, not the coming-soon root. */
export function getAppInviteUrl(origin = WEBSITE_CANONICAL_ORIGIN): string {
  try {
    const url = new URL(origin);
    if (url.hostname === "moments-locaux.com") {
      url.hostname = "www.moments-locaux.com";
    }
    return `${url.origin}${WEBSITE_DOWNLOAD_PATH}`;
  } catch {
    return `${WEBSITE_CANONICAL_ORIGIN}${WEBSITE_DOWNLOAD_PATH}`;
  }
}

/** Opening line sent with an internal event share. */
export const EVENT_SHARE_HOOK = 'Je pense que cet événement pourrait t’intéresser.';

/** Body stored in a direct message. The thread renders it as a tappable moment. */
export function internalEventShareMessage(title: string, eventId: string): string {
  const label = title.trim() || 'Un moment';
  return `${EVENT_SHARE_HOOK}\n${label}\n${getEventAppLink(eventId)}`;
}

const SHARED_EVENT_LINK = /moments-locaux:\/\/events\/([0-9a-fA-F-]{36})/;

export function parseSharedEventMessage(body: string): { eventId: string; title: string; note: string } | null {
  const match = body.match(SHARED_EVENT_LINK);
  if (!match || match.index == null) return null;
  const lines = body
    .slice(0, match.index)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const title = lines.pop();
  if (!title) return null;
  return { eventId: match[1], title, note: lines.join('\n') };
}

export function sharedEventInboxPreview(body: string | null | undefined): string | null {
  if (!body) return null;
  const shared = parseSharedEventMessage(body);
  if (!shared) return null;
  return shared.note || `Moment : ${shared.title}`;
}

export function mayShareEvent(event: ShareableEvent) {
  return /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(event.id)
    && !event.cancelled_at && (!event.visibility || event.visibility === 'public')
    && (!event.status || event.status === 'published');
}

export type ShareableEvent = {
  status?: string | null;
  visibility?: string | null;
  cancelled_at?: string | null;
  id: string;
  title: string;
  external_url?: string | null;
};
