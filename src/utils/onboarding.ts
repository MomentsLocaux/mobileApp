import { preferencePatchFromPushPolicy, type PushPersonalizationAnswers } from './push-personalization';

export type StepId = 'identity' | 'create_why' | 'location' | 'themes' | 'home' | 'create_themes'
  | 'messaging' | 'push_policy' | 'permissions' | 'creator' | 'connector'
  | 'review' | 'tiers' | 'eclairer' | 'mode_hint';

export function onboardingSteps(pro: boolean, creator: boolean, offers: boolean, dashboard = false): StepId[] {
  const steps: StepId[] = ['identity'];
  if (creator && !pro) steps.push('create_why');
  steps.push('location');
  if (!pro) steps.push('themes');
  if (!pro && dashboard) steps.push('home');
  if (!pro && creator) steps.push('create_themes');
  steps.push('messaging', 'push_policy', 'permissions');
  if (pro || creator) steps.push('creator');
  if (pro) steps.push('connector');
  steps.push('review');
  if (!pro && offers) steps.push('tiers', 'eclairer');
  if (!pro && creator) steps.push('mode_hint');
  return steps;
}

export type GrantState = 'granted' | 'denied' | 'undetermined' | 'unavailable';
export type PhoneAccess = Record<'notifications' | 'location' | 'background', GrantState>;

export type OnboardingAlertPack = {
  radiusKm: number;
  frequency: 'weekly' | 'daily';
  maxPerDay: number;
  quietStart: string | null;
  quietEnd: string | null;
  travel: boolean;
  marketing: boolean;
  supportsV2?: boolean;
  proximityLive: boolean;
  social: boolean;
  push: boolean;
};

export function onboardingPreferences(answers: PushPersonalizationAnswers, pack: OnboardingAlertPack, phone: PhoneAccess) {
  const local = answers.policy === 'local';
  const push = pack.push && phone.notifications === 'granted';
  return {
    ...preferencePatchFromPushPolicy(answers),
    ...(phone.notifications !== 'unavailable' ? { push_enabled: push } : {}),
    notify_social: pack.social,
    ...(local ? { notify_frequency: pack.frequency, notify_radius_km: pack.radiusKm } : {}),
    max_push_per_day: pack.maxPerDay,
    quiet_hours_start: pack.quietStart,
    quiet_hours_end: pack.quietEnd,
    ...(pack.supportsV2 ? {
      notify_travel: local && pack.travel,
      notify_marketing: pack.marketing,
      notification_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris',
    } : {}),
    ...(phone.background !== 'unavailable' || !local || !pack.proximityLive ? {
      notify_proximity_live: local && pack.proximityLive && push &&
        phone.location === 'granted' && phone.background === 'granted',
    } : {}),
  };
}
