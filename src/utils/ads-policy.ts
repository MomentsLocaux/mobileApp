/** Home, a list scroll and one event page. Ads stay a minority of the session. */
export const AD_SESSION_CAP = 5;
export const LIST_MIN_EVENTS = 8;
export const LIST_INTERVAL = 8;
/** After the 8th, 16th and 24th event, the rest of the list stays clear. */
export const LIST_MAX_ADS = 3;

const shownSlots = new Set<string>();
const pendingSlots = new Set<string>();

/** Indexes of events that are followed by a list ad. Never the first row. */
export function listAdIndexes(eventCount: number): number[] {
  if (eventCount < LIST_MIN_EVENTS) return [];
  const indexes: number[] = [];
  for (
    let after = LIST_MIN_EVENTS;
    after <= eventCount && indexes.length < LIST_MAX_ADS;
    after += LIST_INTERVAL
  ) {
    indexes.push(after - 1);
  }
  return indexes;
}

// The same position has one identity across widgets, searches and the map drawer.
export function listAdSlot(index: number, eventCount: number, active: boolean): string | null {
  if (!active || !listAdIndexes(eventCount).includes(index)) return null;
  return `list-${index}`;
}

export type AdConsentSnapshot = {
  canRequestAds: boolean;
  consentNotRequired: boolean;
  selectPersonalisedAds: boolean;
  usePreciseGeolocationData: boolean;
};

export type AdPlatform = 'ios' | 'android' | 'other';

export type AdRequestPlan = {
  canRequest: boolean;
  personalized: boolean;
  allowPreciseLocation: boolean;
  requestTrackingPermission: boolean;
};

export function planAdRequest(consent: AdConsentSnapshot, platform: AdPlatform): AdRequestPlan {
  if (!consent.canRequestAds) {
    return {
      canRequest: false,
      personalized: false,
      allowPreciseLocation: false,
      requestTrackingPermission: false,
    };
  }

  const personalized = consent.consentNotRequired || consent.selectPersonalisedAds;
  const allowPreciseLocation = consent.usePreciseGeolocationData === true;
  return {
    canRequest: true,
    personalized,
    allowPreciseLocation,
    requestTrackingPermission: platform === 'ios' && personalized,
  };
}

export function canServeUnit(unitId: string, productionBuild: boolean, testPublisher: string): boolean {
  if (!unitId.trim()) return false;
  return productionBuild !== unitId.includes(testPublisher);
}

export function reserveAdSlot(slotId: string, cap = AD_SESSION_CAP): boolean {
  // A remount, filter change or second results view must not reload the same position.
  if (shownSlots.has(slotId) || pendingSlots.has(slotId)) return false;
  if (shownSlots.size + pendingSlots.size >= cap) return false;
  pendingSlots.add(slotId);
  return true;
}

export function commitAdImpression(slotId: string): void {
  if (pendingSlots.delete(slotId)) shownSlots.add(slotId);
}

export function releaseAdSlot(slotId: string): void {
  pendingSlots.delete(slotId);
}

export function resetAdSession(): void {
  shownSlots.clear();
  pendingSlots.clear();
}

export function adSessionSize(): number {
  return shownSlots.size + pendingSlots.size;
}
