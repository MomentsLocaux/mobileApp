import { weatherKindFromCode, type WeatherKind } from './weather-forecast';

export type Light = 'dawn' | 'day' | 'dusk' | 'night';
export type SceneForecast = {
  timezone?: string;
  hourly?: {
    time?: number[];
    temperature_2m?: (number | null)[];
    weather_code?: (number | null)[];
    precipitation_probability?: (number | null)[];
    wind_speed_10m?: (number | null)[];
  };
  daily?: { sunrise?: number[]; sunset?: number[] };
};

export function sceneWeather(now: Date, forecast?: SceneForecast): { light: Light; weather: WeatherKind; temperature?: number } {
  const t = now.getTime() / 1000;
  const hour = forecast?.hourly?.time?.findIndex(time => time <= t && time + 3600 > t) ?? -1;
  const weather = weatherKindFromCode(forecast?.hourly?.weather_code?.[hour] ?? null);
  const degrees = forecast?.hourly?.temperature_2m?.[hour];
  const conditions = typeof degrees === 'number' && Number.isFinite(degrees)
    ? { weather, temperature: Math.round(degrees) } : { weather };
  const rise = forecast?.daily?.sunrise ?? [];
  const set = forecast?.daily?.sunset ?? [];
  for (let i = 0; i < rise.length; i++) {
    if (!rise[i] || !set[i]) continue;
    if (t >= rise[i] - 1800 && t < rise[i] + 5400) return { light: 'dawn', ...conditions };
    if (t >= set[i] - 3600 && t < set[i] + 1800) return { light: 'dusk', ...conditions };
    if (t >= rise[i] && t < set[i]) return { light: 'day', ...conditions };
  }
  if (hour >= 0 && rise.some(Boolean) && set.some(Boolean)) return { light: 'night', ...conditions };
  // Offline fallback when solar data is missing.
  const h = now.getHours();
  const light = h < 6 || h >= 21 ? 'night' : h < 9 ? 'dawn' : h < 18 ? 'day' : 'dusk';
  return { light, ...conditions };
}

const rounded = (value: number | null | undefined) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : null;

/** Use the forecast's local calendar day, including after midnight in a cached response. */
export function todayWeather(now: Date, forecast?: SceneForecast) {
  const hourly = forecast?.hourly;
  if (!hourly?.time?.length) return null;
  let clock: Intl.DateTimeFormat;
  try {
    clock = new Intl.DateTimeFormat('fr-FR', {
      timeZone: forecast?.timezone, day: '2-digit', month: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
  } catch {
    return null;
  }
  const local = (ms: number) => {
    const parts = clock.formatToParts(ms);
    const read = (key: string) => parts.find(part => part.type === key)?.value;
    return { day: read('day') + '/' + read('month'), time: read('hour') + ' h ' + read('minute') };
  };
  const day = local(now.getTime()).day;
  const sunTime = (times?: number[]) => times?.filter(Number.isFinite)
    .map(t => local(t * 1000)).find(entry => entry.day === day)?.time;
  const sunrise = sunTime(forecast?.daily?.sunrise);
  const sunset = sunTime(forecast?.daily?.sunset);
  const temps: number[] = [];
  const hours = hourly.time.flatMap((time, i) => {
    if (!Number.isFinite(time)) return [];
    const stamp = local(time * 1000);
    if (stamp.day !== day) return [];
    const temperature = rounded(hourly.temperature_2m?.[i]);
    if (temperature != null) temps.push(temperature);
    if ((time + 3600) * 1000 <= now.getTime()) return [];
    const precipitation = rounded(hourly.precipitation_probability?.[i]);
    const weather = weatherKindFromCode(hourly.weather_code?.[i] ?? null);
    return [{
      time, label: stamp.time.replace(/ 00$/, ''), temperature, weather,
      night: Boolean(sunrise && sunset && (stamp.time < sunrise || stamp.time >= sunset)),
      precipitation, wind: rounded(hourly.wind_speed_10m?.[i]),
    }];
  });
  return {
    hours, sunrise, sunset,
    min: temps.length ? Math.min(...temps) : null,
    max: temps.length ? Math.max(...temps) : null,
  };
}
