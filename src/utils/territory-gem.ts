/**
 * Same weights as get_territory_gem. Higher is a better surprise.
 * A saved outing is pushed down. Distance is a ratio of the chosen radius.
 */
export const TERRITORY_GEM_WEIGHTS = {
  rareCategory: 40,
  insolite: 25,
  freshPublication: 20,
  distance: 40,
  saved: 30,
} as const;

export function scoreTerritoryGem(input: {
  hasCategory: boolean;
  categorySeenInLastGems: boolean;
  insolite: boolean;
  publishedWithin7Days: boolean;
  distanceRatio: number;
  saved: boolean;
}): number {
  const ratio = Math.max(0, Math.min(1, input.distanceRatio));
  const rare = input.hasCategory && !input.categorySeenInLastGems ? TERRITORY_GEM_WEIGHTS.rareCategory : 0;
  const insolite = input.insolite ? TERRITORY_GEM_WEIGHTS.insolite : 0;
  const fresh = input.publishedWithin7Days ? TERRITORY_GEM_WEIGHTS.freshPublication : 0;
  const distance = Math.round(TERRITORY_GEM_WEIGHTS.distance * ratio);
  const saved = input.saved ? TERRITORY_GEM_WEIGHTS.saved : 0;
  return rare + insolite + fresh - distance - saved;
}

export type TerritoryGemSlot = {
  eventId: string;
  replaced: boolean;
};

export type TerritoryGemResolution = {
  action: 'keep' | 'assign' | 'replace' | 'hide';
  eventId: string | null;
};

/**
 * One stored event per day, cell and radius.
 * A missing event is replaced once. A second miss hides the module.
 */
export function resolveTerritoryGem(
  slot: TerritoryGemSlot | null,
  rankedEligibleIds: readonly string[],
): TerritoryGemResolution {
  const eligible = rankedEligibleIds.filter((id) => id.length > 0);
  if (slot && eligible.includes(slot.eventId)) {
    return { action: 'keep', eventId: slot.eventId };
  }
  const replacement = eligible.find((id) => id !== slot?.eventId) ?? null;
  if (!slot) {
    return replacement
      ? { action: 'assign', eventId: replacement }
      : { action: 'hide', eventId: null };
  }
  if (!slot.replaced && replacement) {
    return { action: 'replace', eventId: replacement };
  }
  return { action: 'hide', eventId: null };
}
