import { useEffect, useRef } from 'react';
import {
  configureNotificationHandler,
  registerForPushNotificationsAsync,
  routeFromNotificationData,
  subscribeToNotificationResponses,
  unregisterCurrentDevice,
} from '@/services/push.service';

/**
 * Wires Expo push notifications to the authenticated session:
 *  - configures foreground presentation
 *  - refreshes the device token on login when permission is already granted,
 *    removes it on logout. The system prompt is not raised here.
 *  - routes notification taps (foreground + cold start) to the right screen
 */
export function usePushNotifications(userId?: string | null) {
  const prevUserId = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    configureNotificationHandler();
  }, []);

  useEffect(() => {
    const prev = prevUserId.current;
    prevUserId.current = userId ?? null;

    if (userId) {
      registerForPushNotificationsAsync(userId);
    } else if (prev) {
      unregisterCurrentDevice();
    }
  }, [userId]);

  useEffect(() => {
    return subscribeToNotificationResponses(routeFromNotificationData);
  }, []);
}
