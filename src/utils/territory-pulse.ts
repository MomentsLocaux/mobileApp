/** Same public floor as the existing « tendance » filter (10 interests). */
export const TERRITORY_INTEREST_THRESHOLD = 10;

export const TERRITORY_PULSE_KINDS = ['starting_soon', 'new_event', 'memory', 'interest'] as const;

export type TerritoryPulseKind = (typeof TERRITORY_PULSE_KINDS)[number];

export type TerritoryPulseInput = {
  kind: TerritoryPulseKind;
  title: string;
  city: string | null;
  occurredAt: string | null;
  count: number | null;
  live: boolean;
};

export type TerritoryPulseLine = {
  headline: string;
  detail: string;
  meta: string;
};

const minute = 60_000;
const week = 7 * 24 * 60 * minute;

function elapsedLabel(age: number) {
  const minutes = Math.floor(age / minute);
  if (!minutes) return 'à l’instant';
  if (minutes < 60) return `il y a ${minutes} min`;
  if (minutes < 1440) return `il y a ${Math.floor(minutes / 60)} h`;
  return `il y a ${Math.floor(minutes / 1440)} j`;
}

export function formatTerritoryPulse(
  item: TerritoryPulseInput,
  now: Date = new Date(),
): TerritoryPulseLine | null {
  const detail = item.title.trim();
  if (!detail) return null;
  const city = item.city?.trim() || '';
  if (item.kind === 'interest') {
    const count = item.count ?? 0;
    if (!Number.isSafeInteger(count) || count < TERRITORY_INTEREST_THRESHOLD) return null;
    return { headline: `${count} personnes intéressées`, detail, meta: city };
  }

  const age = now.getTime() - Date.parse(item.occurredAt ?? '');
  if (!Number.isFinite(age)) return null;
  if (item.kind === 'starting_soon') {
    if (age < -120 * minute) return null;
    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);
    if (age > 120 * minute && Date.parse(item.occurredAt ?? '') < dayStart.getTime()) return null;
    const minutes = Math.ceil(-age / minute);
    return {
      headline: item.live || age >= 0 ? 'En cours' : `Début dans ${minutes} min`,
      detail,
      meta: city,
    };
  }
  if (age < 0 || age > week) return null;
  const headline = item.kind === 'memory'
    ? 'Un nouveau souvenir partagé'
    : city ? `Un nouvel événement à ${city}` : 'Un nouvel événement';
  return { headline, detail, meta: elapsedLabel(age) };
}

// The pulse RPC does not check author blocks. Only link to posts returned
// by the viewer's album query, which applies blocks in both directions.
export function isVisiblePulseItem(
  item: TerritoryPulseInput & { eventId: string; postId: string | null; viewKey: string | null },
  memories: readonly { eventId: string; postId: string; viewKey: string }[],
  now: Date,
): boolean {
  if (!formatTerritoryPulse(item, now)) return false;
  return item.kind !== 'memory' || memories.some(memory =>
    memory.postId === item.postId && memory.eventId === item.eventId && memory.viewKey === item.viewKey,
  );
}

/** The gallery owns album posts. Pulse links each distinct outing only once. */
export function selectPulseRows<T extends { kind: TerritoryPulseKind; eventId: string }>(
  items: readonly T[], memories: readonly { eventId: string }[], socialId?: string,
) {
  const used = new Set(memories.map(memory => memory.eventId));
  const rows: T[] = [];
  for (const kind of ['new_event', 'starting_soon', 'interest'] as const) {
    const item = items.find(row => row.kind === kind && !used.has(row.eventId));
    if (item) {
      used.add(item.eventId);
      rows.push(item);
    }
  }
  return { rows, showSocial: Boolean(socialId && !used.has(socialId)) };
}
