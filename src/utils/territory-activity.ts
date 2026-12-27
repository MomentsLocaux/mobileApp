export const TERRITORY_CELL_DEGREES = 0.02;
export const TERRITORY_RADII_KM = [5, 20, 40, 80] as const;
export type TerritoryRadiusKm = (typeof TERRITORY_RADII_KM)[number];

export type TerritorySource = 'manual' | 'gps' | 'profile';

export type TerritoryPoint = { latitude: number; longitude: number };
export type Notebook = { center: TerritoryPoint; label: string; radiusKm: number; day: string };

export type TerritoryActivityFactors = {
  volume: number;
  diversity: number;
  temporality: number;
  proximity: number;
};

export type TerritoryActivityScore = {
  reliability: 'ok' | 'insufficient';
  index: number | null;
  factors: TerritoryActivityFactors;
};

const clampUnit = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

/** Logarithmic volume. At 20 km, 25 events saturate the factor. */
export function territoryVolumeScore(eventCount: number, radiusKm: number): number {
  const count = Math.max(0, eventCount);
  const radius = Math.max(5, radiusKm);
  const cap = 25 * Math.sqrt(radius / 20);
  if (cap <= 0) return 0;
  return clampUnit((100 * Math.log(1 + count)) / Math.log(1 + cap));
}

export function territoryDiversityScore(categoryCount: number): number {
  return clampUnit((100 * Math.max(0, categoryCount)) / 6);
}

/**
 * I = 0.40 V + 0.25 D + 0.20 T + 0.15 P.
 * Below 3 geolocated events over 14 days the catalog is too thin for a score.
 */
export function scoreTerritoryActivity(input: {
  windowCount: number;
  categoryCount: number;
  temporality: number;
  proximity: number;
  catalog14d: number;
  radiusKm: number;
}): TerritoryActivityScore {
  const factors = {
    volume: territoryVolumeScore(input.windowCount, input.radiusKm),
    diversity: territoryDiversityScore(input.categoryCount),
    temporality: clampUnit(input.temporality),
    proximity: clampUnit(input.proximity),
  };
  if (input.catalog14d < 3) {
    return { reliability: 'insufficient', index: null, factors };
  }
  const index = clampUnit(
    0.4 * factors.volume +
      0.25 * factors.diversity +
      0.2 * factors.temporality +
      0.15 * factors.proximity,
  );
  return { reliability: 'ok', index, factors };
}

export function activityLevel(index: number) {
  return index < 35 ? 0 : index < 60 ? 1 : index < 80 ? 2 : 3;
}

export function territoryActivityLegend(index: number): string {
  return [
    'Une journée tranquille', 'De belles découvertes à faire',
    'Une journée animée', 'Un territoire en effervescence',
  ][activityLevel(index)];
}

export function snapTerritoryCenter(point: TerritoryPoint): TerritoryPoint {
  const snap = (value: number) =>
    Number((Math.round(value / TERRITORY_CELL_DEGREES) * TERRITORY_CELL_DEGREES).toFixed(2));
  return { latitude: snap(point.latitude), longitude: snap(point.longitude) };
}

export function territoryCellKey(point: TerritoryPoint): string {
  const snapped = snapTerritoryCenter(point);
  return `${snapped.latitude.toFixed(2)}:${snapped.longitude.toFixed(2)}`;
}

export function nearestTerritoryRadius(radiusKm: number): TerritoryRadiusKm {
  return TERRITORY_RADII_KM.reduce((best, candidate) =>
    Math.abs(candidate - radiusKm) < Math.abs(best - radiusKm) ? candidate : best,
  );
}

export function nextTerritoryRadius(radiusKm: number): TerritoryRadiusKm | null {
  const current = nearestTerritoryRadius(radiusKm);
  const index = TERRITORY_RADII_KM.indexOf(current);
  return TERRITORY_RADII_KM[index + 1] ?? null;
}

export function territoryZoneLabel(
  source: TerritorySource | null,
  manualLabel: string | undefined,
  gpsCity: string | null,
  profileCity: string,
): string {
  if (source === 'manual') return manualLabel?.trim() || 'Zone choisie';
  if (source === 'gps') return gpsCity?.trim() || 'Autour de toi';
  if (source === 'profile') return profileCity;
  return 'Choisir un lieu';
}

export function resolveTerritoryContext(input: {
  manual: TerritoryPoint | null;
  gps: TerritoryPoint | null;
  residence: TerritoryPoint | null;
  radiusKm?: number | null;
}): {
  center: TerritoryPoint | null;
  source: TerritorySource | null;
  snapped: TerritoryPoint | null;
  cellKey: string | null;
  radiusKm: number;
} {
  const radiusKm = Math.min(80, Math.max(5, input.radiusKm ?? 20));
  const manual = finitePoint(input.manual);
  const gps = finitePoint(input.gps);
  const residence = finitePoint(input.residence);
  const chosen = manual
    ? { center: manual, source: 'manual' as const }
    : gps
      ? { center: gps, source: 'gps' as const }
      : residence
        ? { center: residence, source: 'profile' as const }
        : null;
  if (!chosen) {
    return { center: null, source: null, snapped: null, cellKey: null, radiusKm };
  }
  const snapped = snapTerritoryCenter(chosen.center);
  return {
    center: chosen.center,
    source: chosen.source,
    snapped,
    cellKey: territoryCellKey(chosen.center),
    radiusKm,
  };
}

function finitePoint(point: TerritoryPoint | null): TerritoryPoint | null {
  if (!point) return null;
  if (!Number.isFinite(point.latitude) || !Number.isFinite(point.longitude)) return null;
  return point;
}

/** Local midnight, sent to SQL so the day is not UTC date_trunc. */
export function localDayStartIso(now: Date): string {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return start.toISOString();
}

/** Device calendar day. The gem key uses this, not the UTC date. */
export function localDateKey(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function buildTerritoryGreeting(firstName: string | null | undefined, now: Date): string {
  const name = firstName?.trim().split(/\s+/)[0];
  const hello = name ? `Bonjour ${name} !` : 'Bonjour !';
  const hour = now.getHours();
  const day = now.getDay();
  const weekendStarting = (day === 5 && hour >= 16) || ((day === 6 || day === 0) && hour < 12);
  if (weekendStarting) return 'Ton week-end commence ici';
  if (hour >= 18) return 'Et si tu sortais ce soir ?';
  if (hour >= 14) return 'Une envie de sortir cet après-midi ?';
  return hello;
}

/**
 * The banner keeps the threshold captured for this session and territory.
 * A newer stored visit must not hide the banner before the next cold start.
 */
export function freezeVisitThreshold(
  session: Map<string, string | null>,
  territoryKey: string,
  stored: string | null,
): string | null {
  if (!session.has(territoryKey)) session.set(territoryKey, stored);
  return session.get(territoryKey) ?? null;
}

export function formatTerritoryCount(count: number, truncated: boolean): string {
  if (truncated && count > 80) return '80+';
  return String(Math.max(0, count));
}
