import { useEffect, useState } from 'react';
import { reverseGeocodeAsync } from 'expo-location';
import { getVisibleHomeLocation } from '@/services/home-location.service';
import { MapboxService } from '@/services/mapbox.service';
import type { TerritoryPoint } from '@/utils/territory-activity';

type Residence = { userId: string; city: string; center: TerritoryPoint | null };

/** Look up the saved home only when neither a search nor a GPS fix is available. */
export function useHomeResidence(enabled: boolean, userId: string, city: string) {
  const [home, setHome] = useState<Residence | null>(null);
  useEffect(() => {
    if (!enabled || !userId || !city) return;
    let active = true;
    async function load() {
      const coords = await getVisibleHomeLocation(userId);
      if (!active) return;
      let center: TerritoryPoint | null = null;
      if (coords) {
        center = { latitude: coords.lat, longitude: coords.lon };
      } else {
        // Older profiles can contain just the town name. Avoid guessing between namesakes.
        const results = await MapboxService.search(city, { types: 'place' });
        const matches = results.filter(result => result.city.localeCompare(city, 'fr', { sensitivity: 'base' }) === 0);
        if (matches.length === 1) {
          const { latitude, longitude } = matches[0];
          center = { latitude, longitude };
        }
      }
      if (active) setHome({ userId, city, center });
    }
    void load().catch(() => { if (active) setHome({ userId, city, center: null }); });
    return () => { active = false; };
  }, [enabled, userId, city]);
  const resolved = home?.userId === userId && home.city === city;
  return {
    center: resolved ? home.center : null,
    pending: enabled && !!userId && !!city && !resolved,
  };
}

/** Never show a previous town while the system is resolving a new position. */
export function useGpsCity(point: TerritoryPoint | null) {
  const [result, setResult] = useState<{ key: string; city: string } | null>(null);
  const latitude = point?.latitude;
  const longitude = point?.longitude;
  const key = `${latitude}:${longitude}`;
  useEffect(() => {
    if (latitude == null || longitude == null) return;
    let active = true;
    void reverseGeocodeAsync({ latitude, longitude }).then(([address]) => {
      if (active) setResult({ key, city: address?.city?.trim() || '' });
    }).catch(() => { if (active) setResult(null); });
    return () => { active = false; };
  }, [key, latitude, longitude]);
  return result?.key === key ? result.city : null;
}
