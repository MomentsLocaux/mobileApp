/**
 * Mobile feature flags — single source of truth for MVP / V1 / V2 surface gates.
 *
 * Store-ready MVP defaults (when env unset):
 * - socialPeers ON
 * - eventCreate / checkin / offers / diffuseur OFF (V1)
 * - gamification / discovery / contests OFF (V2)
 *
 * Convention:
 * - EXPO_PUBLIC_FEATURE_<NAME>=true to enable
 * - EXPO_PUBLIC_FEATURE_<NAME>=false to force off (wins over legacy aliases)
 * Restart Metro after changing any flag.
 */

/** Prefer FEATURE_* ; legacy only if FEATURE_* unset. Explicit false always wins. */
const featureOrLegacy = (
  featureValue: string | undefined,
  legacyValue: string | undefined,
): boolean => {
  if (featureValue === 'true') return true;
  if (featureValue === 'false') return false;
  return legacyValue === 'true';
};

export const features = {
  /**
   * MVP — peer social: find/follow members + “aimé par mes suivis” on events.
   * Default ON. Set EXPO_PUBLIC_FEATURE_SOCIAL_PEERS=false to hide.
   * Not creator-follow / not creator directory rankings.
   */
  socialPeers: process.env.EXPO_PUBLIC_FEATURE_SOCIAL_PEERS !== 'false',
  /** V1 — event creation, ModeSwitch, mes events (organizer list) */
  eventCreate: process.env.EXPO_PUBLIC_FEATURE_EVENT_CREATE === 'true',
  /** V1 — QR / geo check-in + creator QR share */
  checkin: process.env.EXPO_PUBLIC_FEATURE_CHECKIN === 'true',
  /** V1 — Nos offres / Habitué–Éclaireur paywall surfaces */
  offers: process.env.EXPO_PUBLIC_FEATURE_OFFERS === 'true',
  /** V1 — Professionnel onboarding + Diffuseur packs / analytics */
  diffuseur: process.env.EXPO_PUBLIC_FEATURE_DIFFUSEUR === 'true',
  /** V2 — Lumo wallet, shop, missions, pass */
  gamification: featureOrLegacy(
    process.env.EXPO_PUBLIC_FEATURE_GAMIFICATION,
    process.env.EXPO_PUBLIC_GAMIFICATION_ENABLED,
  ),
  /** V2 — Discovery Engine module */
  discovery: featureOrLegacy(
    process.env.EXPO_PUBLIC_FEATURE_DISCOVERY,
    process.env.EXPO_PUBLIC_DISCOVERY_ENABLED,
  ),
  /** V2 — background capture (requires discovery) */
  discoveryCapture: featureOrLegacy(
    process.env.EXPO_PUBLIC_FEATURE_DISCOVERY_CAPTURE,
    process.env.EXPO_PUBLIC_DISCOVERY_CAPTURE_ENABLED,
  ),
  /** V2 — contests */
  contests: process.env.EXPO_PUBLIC_FEATURE_CONTESTS === 'true',
  /**
   * Spike — Roadtrip planner (events along a planned journey).
   * Independent from the Discovery Engine: never gate on `discovery`.
   */
  roadtrip: process.env.EXPO_PUBLIC_FEATURE_ROADTRIP === 'true',
  /**
   * Alpha — Lumia conversational chat.
   * EAS production/preview set EXPO_PUBLIC_FEATURE_LUMIA_CHAT=true.
   * No entry point when unset/false.
   */
  lumiaChat: process.env.EXPO_PUBLIC_FEATURE_LUMIA_CHAT === 'true',
  /**
   * Alpha — suggest an event from a poster photo (AI prefill → existing create form).
   * Independent from `eventCreate`: discover users can suggest without full creation mode.
   * EAS production/preview set EXPO_PUBLIC_FEATURE_EVENT_SUGGEST=true.
   */
  eventSuggest: process.env.EXPO_PUBLIC_FEATURE_EVENT_SUGGEST === 'true',
  /**
   * Progressive rollout — collaborative event album.
   * Default OFF until album migrations and RLS have been human-validated.
   */
  eventAlbum: process.env.EXPO_PUBLIC_FEATURE_EVENT_ALBUM === 'true',
  /**
   * Home territory block: activity index, outing counters, discoveries since last visit.
   * Default OFF so the Alpha home stays unchanged until the lot is accepted.
   */
  homeTerritory: process.env.EXPO_PUBLIC_FEATURE_HOME_TERRITORY === 'true',
  /**
   * Free-tier native ad cards (Google AdMob).
   * Default OFF. A native rebuild with this flag on is required before any ad request.
   * Real AdMob IDs stay in EAS env, not in git.
   */
  ads: process.env.EXPO_PUBLIC_FEATURE_ADS === 'true',
  /**
   * Event sheet « À côté ». Default OFF.
   * Set EXPO_PUBLIC_FEATURE_NEARBY_PLACES=true to load Mapbox category search.
   * Uses the existing public EXPO_PUBLIC_MAPBOX_TOKEN. A secret sk. token is ignored.
   */
  nearbyPlaces: process.env.EXPO_PUBLIC_FEATURE_NEARBY_PLACES === 'true',
} as const;

export type FeatureFlag = keyof typeof features;

export function isFeatureEnabled(flag: FeatureFlag): boolean {
  return features[flag];
}

/** Keep discovery previews and Lumia aligned with the actual Home rollout. */
export const homeDashboardEnabled = features.homeTerritory || (typeof __DEV__ !== 'undefined' && __DEV__);
