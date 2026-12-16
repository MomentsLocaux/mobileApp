import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import type { TerritoryPoint } from '@/utils/territory-activity';
import { sceneWeather, type SceneForecast } from '@/utils/territory-scene';

const cache = new Map<string, { until: number; data?: SceneForecast }>();
const pending = new Map<string, Promise<SceneForecast | undefined>>();

async function forecastFor(cell: string) {
  const cached = cache.get(cell);
  if (cached && cached.until > Date.now()) return cached.data;
  const existing = pending.get(cell);
  if (existing) return existing;
  const [latitude, longitude] = cell.split(',');
  const params = new URLSearchParams({
    latitude, longitude, timezone: 'auto', timeformat: 'unixtime',
    forecast_days: '2', daily: 'sunrise,sunset',
    hourly: 'weather_code,temperature_2m,precipitation_probability,wind_speed_10m',
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  const request = fetch('https://api.open-meteo.com/v1/forecast?' + params, { signal: controller.signal })
    .then(async response => {
      if (!response.ok) return undefined;
      const data: SceneForecast = await response.json();
      return Array.isArray(data?.hourly?.time) && Array.isArray(data.daily?.sunrise)
        && Array.isArray(data.daily?.sunset) && Array.isArray(data.hourly.weather_code) ? data : undefined;
    })
    .catch(() => undefined)
    .then(data => {
      const result = data ?? cached?.data;
      cache.set(cell, { data: result, until: Date.now() + (data ? 180 : 15) * 60000 });
      if (cache.size > 8) cache.delete([...cache.keys()][0]);
      return result;
    })
    .finally(() => { clearTimeout(timer); pending.delete(cell); });
  pending.set(cell, request);
  return request;
}

export function useTerritoryWeather(center: TerritoryPoint | null, now: Date) {
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const cell = center ? center.latitude.toFixed(1) + ',' + center.longitude.toFixed(1) : '';
  const [snapshot, setSnapshot] = useState<{ cell: string; data?: SceneForecast }>();
  const running = active && focused && Boolean(cell);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (!running) return;
    let cancelled = false;
    void forecastFor(cell).then(data => {
      if (!cancelled) setSnapshot(prev => prev?.cell === cell && prev.data === data ? prev : { cell, data });
    });
    return () => { cancelled = true; };
  }, [cell, running, now]);
  const forecast = snapshot?.cell === cell ? snapshot.data : undefined;
  return { ...sceneWeather(now, forecast), running, now, forecast };
}

export type TerritoryWeather = ReturnType<typeof useTerritoryWeather>;
