import { PreferencesService } from '@/services/preferences.service';
import { PROXIMITY_ALERT_CONFIG } from '@/constants/proximity-alert';
import { supabase } from '@/lib/supabase/client';

let lastCheck: LastCheck | null = null;

type LastCheck = {
  owner: string;
  at: number;
  latitude: number;
  longitude: number;
};

function haversineMeters(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Keep the throttle in memory. Server-side limits also apply after a cold start.
export const ProximityAlertService = {
  async reportIfDue(coords: { latitude: number; longitude: number }): Promise<number> {
    const now = Date.now();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) return 0;

    const owner = session.user.id;
    const last = lastCheck?.owner === owner ? lastCheck : null;
    if (last && now - last.at < PROXIMITY_ALERT_CONFIG.minIntervalMs) return 0;
    const prefs = await PreferencesService.getMine(owner);
    if (prefs.notify_travel && prefs.notify_event_nearby) {
      // Only a coarse cell is needed to confirm a stay, even when stationary.
      const { error } = await supabase.rpc('nv2_observe' as never, {
        p_user: owner,
        p_lat: Math.round(coords.latitude * 100) / 100,
        p_lon: Math.round(coords.longitude * 100) / 100,
      } as never);
      if (error) console.warn('[travel] observation unavailable', error.code);
    }
    if (!prefs.notify_proximity_live) {
      lastCheck = { owner, at: now, ...coords };
      return 0;
    }
    if (last && haversineMeters(last, coords) < PROXIMITY_ALERT_CONFIG.minMoveMeters) return 0;
    const { data, error } = await supabase.rpc('report_proximity_live_alerts', {
      p_lat: coords.latitude,
      p_lon: coords.longitude,
      p_radius_m: PROXIMITY_ALERT_CONFIG.radiusMeters,
      p_soon_hours: PROXIMITY_ALERT_CONFIG.soonHours,
    });

    lastCheck = {
      owner,
      at: now,
      latitude: coords.latitude,
      longitude: coords.longitude,
    };

    if (error) {
      console.warn('[proximity-alert] report failed', error.message);
      return 0;
    }

    return typeof data === 'number' ? data : 0;
  },

  async clearLocalThrottle(): Promise<void> {
    lastCheck = null;
  },
};
