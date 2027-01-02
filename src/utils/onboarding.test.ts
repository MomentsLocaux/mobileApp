import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { onboardingPreferences, onboardingSteps, type OnboardingAlertPack, type PhoneAccess } from './onboarding';
import { buildPushPersonalizationAnswers } from './push-personalization';

const pack: OnboardingAlertPack = {
  push: true, social: false, radiusKm: 50, frequency: 'daily', maxPerDay: 2,
  quietStart: '23:00:00', quietEnd: '07:00:00', travel: true, marketing: false,
  supportsV2: true, proximityLive: true,
};
const granted: PhoneAccess = { notifications: 'granted', location: 'granted', background: 'granted' };
const local = buildPushPersonalizationAnswers({ policy: 'local', answeredAt: '2026-12-31T12:00:00Z' })!;

describe('onboarding profil en premier', () => {
  it('starts on identity and finishes on a single review', () => {
    assert.deepEqual(onboardingSteps(false, false, false),
      ['identity', 'location', 'themes', 'messaging', 'push_policy', 'permissions', 'review']);
    assert.deepEqual(onboardingSteps(false, false, false, true),
      ['identity', 'location', 'themes', 'home', 'messaging', 'push_policy', 'permissions', 'review']);
    assert.equal(onboardingSteps(true, false, false, true).includes('home'), false);
    assert.deepEqual(onboardingSteps(false, true, false, true).slice(3, 6), ['themes', 'home', 'create_themes']);
    assert.deepEqual(onboardingSteps(true, true, true).slice(-3), ['creator', 'connector', 'review']);
    assert.deepEqual(onboardingSteps(false, true, true).slice(-5), ['creator', 'review', 'tiers', 'eclairer', 'mode_hint']);
  });
  it('does not re-enable local alerts after a change to essential', () => {
    const saved = onboardingPreferences({ ...local, policy: 'essentiel' }, pack, granted);
    assert.equal(saved.notify_event_nearby, false);
    assert.equal(saved.notify_event_reminders, true);
    assert.equal(saved.notify_proximity_live, false);
    assert.equal(saved.notify_travel, false);
    assert.equal(saved.notify_social, false);
    assert.equal('notify_radius_km' in saved, false);
  });
  it('keeps preferences even when the device declines notifications', () => {
    const saved = onboardingPreferences(local, pack, { ...granted, notifications: 'denied' });
    assert.equal(saved.push_enabled, false);
    assert.equal(saved.notify_proximity_live, false);
    assert.equal(saved.notify_frequency, 'daily');
    assert.equal(saved.max_push_per_day, 2);
    assert.equal(saved.quiet_hours_start, pack.quietStart);
    assert.equal(saved.notify_radius_km, 50);
  });
  it('requires explicit opt-in and both location grants for proximity', () => {
    assert.equal(onboardingPreferences(local, pack, granted).notify_proximity_live, true);
    assert.equal(onboardingPreferences(local, { ...pack, push: false }, granted).notify_proximity_live, false);
    assert.equal(onboardingPreferences(local, pack, { ...granted, background: 'denied' }).notify_proximity_live, false);
    assert.equal(onboardingPreferences(local, pack, { ...granted, location: 'denied' }).notify_proximity_live, false);
    assert.equal('notify_travel' in onboardingPreferences(local, { ...pack, supportsV2: false }, granted), false);
  });
});
