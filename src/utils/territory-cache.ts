/** Freshness windows for the home territory. A manual refresh ignores them. */
export const TERRITORY_CACHE_TTL = {
  overviewMs: 5 * 60_000,
  poolMs: 2 * 60_000,
  memoriesMs: 5 * 60_000,
  pulseMs: 3 * 60_000,
  gemMs: 10 * 60_000,
  privateMs: 45_000,
} as const;

export function isCacheFresh(fetchedAt: number, now: number, ttlMs: number): boolean {
  return fetchedAt > 0 && now >= fetchedAt && now - fetchedAt < ttlMs;
}
