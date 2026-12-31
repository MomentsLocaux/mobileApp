import { AnalyticsService } from '@/services/analytics.service';
import { Alert, Share } from 'react-native';
import { WEBSITE_CANONICAL_ORIGIN } from '../constants/website';
import { openInAppEventShare } from './event-share-host';
import {
  getAppInviteUrl,
  getEventShareMessage, mayShareEvent,
  type ShareableEvent,
} from './event-share-message';

export {
  getAppInviteUrl,
  getAppShareMessage,
  getEventAppLink,
  getEventShareMessage,
  getEventShareUrl,
  internalEventShareMessage,
  parseSharedEventMessage,
  sharedEventInboxPreview,
} from './event-share-message';
export type { ShareableEvent } from './event-share-message';

const DEFAULT_SHARE_ORIGIN = WEBSITE_CANONICAL_ORIGIN;

export function getPublicShareOrigin(): string {
  const raw = process.env.EXPO_PUBLIC_APP_SHARE_URL || DEFAULT_SHARE_ORIGIN;
  return raw.replace(/\/+$/, '');
}

export function getPublicInviteUrl(): string {
  return getAppInviteUrl(getPublicShareOrigin());
}

export async function shareEventExternally(event: ShareableEvent): Promise<void> {
  if (!mayShareEvent(event)) {
    Alert.alert('Partage indisponible', 'Cette sortie ne peut plus être partagée.');
    return;
  }
  AnalyticsService.track('event_share_opened');
  try {
    const result = await Share.share({
      message: getEventShareMessage(event.title, event.id),
      title: event.title.trim() || 'Moments Locaux',
    });
    if (result.action === Share.sharedAction) {
      const { markDiscoveryView } = await import('@/store/discoveryViews');
      markDiscoveryView(event.id, 'share');
    }
  } catch {
    Alert.alert('Partage impossible', 'Impossible d’ouvrir le partage pour le moment.');
  }
}

export async function sharePublishedEvent(event: ShareableEvent): Promise<void> {
  if (!mayShareEvent(event)) {
    Alert.alert('Partage indisponible', 'Cette sortie ne peut plus être partagée.');
    return;
  }
  if (openInAppEventShare(event)) return;
  await shareEventExternally(event);
}
