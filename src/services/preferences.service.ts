import {parseLayout,type HomeLayout} from '@/utils/home-preferences';
import Constants from 'expo-constants';
import { supabase } from '@/lib/supabase/client';
import {
  CATEGORY_VISUAL_LABELS,
  type CategoryVisualSlug,
} from '@/constants/category-visuals';
import {
  parsePushPersonalization,
  preferencePatchFromPushPolicy,
  type PushPersonalizationAnswers,
} from '@/utils/push-personalization';

export type NotifyFrequency = 'daily' | 'weekly';

/** Social visibility of home_location (SCRUM-74). Nearby alerts stay separate. */
export type LocationVisibility = 'nobody' | 'friends' | 'followers' | 'public';

const LOCATION_VISIBILITY_VALUES: LocationVisibility[] = ['nobody', 'friends', 'followers', 'public'];

export function normalizeLocationVisibility(value: unknown): LocationVisibility {
  return LOCATION_VISIBILITY_VALUES.includes(value as LocationVisibility)
    ? (value as LocationVisibility)
    : 'nobody';
}

/** HH:MM:SS or HH:MM from Postgres `time`, or null when quiet hours off. */
export type QuietTime = string | null;

export type UserPreferences = {
  user_id: string;
  notify_travel?: boolean;
  notify_marketing?: boolean;
  notification_timezone?: string;
  push_enabled: boolean;
  email_enabled: boolean;
  notify_event_nearby: boolean;
  /** PUSH-P0-003: approach alerts near live/soon events (background location). */
  notify_proximity_live: boolean;
  notify_rewards: boolean;
  notify_social: boolean;
  notify_radius_km: number;
  notify_frequency: NotifyFrequency;
  notify_followed_creator: boolean;
  notify_event_reminders: boolean;
  discovery_push_enabled: boolean;
  right_now_push_enabled: boolean;
  break_loop_push_enabled: boolean;
  life_insight_push_enabled: boolean;
  discovery_max_push_per_week: number;
  max_push_per_day: number;
  quiet_hours_start: QuietTime;
  quiet_hours_end: QuietTime;
  preferred_category_slugs: string[];
  location_visibility: LocationVisibility;
  /** Questionnaire snapshot. Null until the onboarding policy step is answered. */
  push_personalization: PushPersonalizationAnswers | null;
};

const PREF_FIELDS =
  'user_id, notify_travel, notify_marketing, notification_timezone, push_enabled, email_enabled, notify_event_nearby, notify_proximity_live, notify_rewards, notify_social, notify_radius_km, notify_frequency, notify_followed_creator, notify_event_reminders, discovery_push_enabled, right_now_push_enabled, break_loop_push_enabled, life_insight_push_enabled, discovery_max_push_per_week, max_push_per_day, quiet_hours_start, quiet_hours_end, preferred_category_slugs, location_visibility, push_personalization';

// Mirrors the column defaults so a user without a row still sees sane values.
export const DEFAULT_PREFERENCES: Omit<UserPreferences, 'user_id'> = {
  push_enabled: true,
  email_enabled: false,
  notify_event_nearby: true,
  notify_proximity_live: false,
  notify_rewards: false,
  notify_social: true,
  notify_radius_km: 25,
  notify_frequency: 'weekly',
  notify_followed_creator: false,
  notify_event_reminders: true,
  discovery_push_enabled: false,
  right_now_push_enabled: false,
  break_loop_push_enabled: false,
  life_insight_push_enabled: false,
  discovery_max_push_per_week: 3,
  max_push_per_day: 3,
  quiet_hours_start: '22:00:00',
  quiet_hours_end: '08:00:00',
  preferred_category_slugs: [],
  location_visibility: 'nobody',
  push_personalization: null,
};

export const THEME_CHIP_LABELS: Record<CategoryVisualSlug, string> = CATEGORY_VISUAL_LABELS;

const normalizeQuietTime = (value: unknown): QuietTime => {
  if (value == null || value === '') return null;
  const raw = String(value);
  const match = raw.match(/^(\d{2}):(\d{2})(?::\d{2})?/);
  if (!match) return null;
  return `${match[1]}:${match[2]}:00`;
};

const normalizePrefs = (row: Record<string, unknown>, userId: string): UserPreferences => ({
  user_id: userId,
  ...DEFAULT_PREFERENCES,
  ...(row as Partial<UserPreferences>),
  notify_frequency: row.notify_frequency === 'daily' ? 'daily' : 'weekly',
  quiet_hours_start: normalizeQuietTime(row.quiet_hours_start),
  quiet_hours_end: normalizeQuietTime(row.quiet_hours_end),
  preferred_category_slugs: Array.isArray(row.preferred_category_slugs)
    ? (row.preferred_category_slugs as string[])
    : [],
  location_visibility: normalizeLocationVisibility(row.location_visibility),
  max_push_per_day:
    typeof row.max_push_per_day === 'number' ? row.max_push_per_day : DEFAULT_PREFERENCES.max_push_per_day,
  push_personalization: parsePushPersonalization(row.push_personalization),
});

const locationListeners = new Set<(id: string) => void>();

export const PreferencesService = {
  async readHomeLayout(userId: string) {
    const { data, error } = await supabase.from('user_preferences')
      .select('home_layout').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    const raw = (data as { home_layout?: unknown } | null)?.home_layout;
    const layout = parseLayout(raw);
    if (raw != null && !layout) throw new Error('Version de disposition inconnue');
    return layout;
  },

  async writeHomeLayout(userId: string, layout: HomeLayout, previous?: number) {
    // Only insert a missing row. Never overwrite another device's concurrent save.
    if (previous == null) {
      const { error } = await supabase.from('user_preferences').upsert(
        { user_id: userId, home_layout: layout } as never,
        { onConflict: 'user_id', ignoreDuplicates: true },
      );
      if (error) throw error;
    }
    const query = supabase.from('user_preferences')
      .update({ home_layout: layout, updated_at: new Date().toISOString() } as never).eq('user_id', userId);
    const { error } = await (previous == null ? query.is('home_layout', null)
      : query.eq('home_layout->>updatedAt', String(previous)));
    if (error) throw error;
  },

  onLocationPreferenceChange(listener: (userId: string) => void) {
    locationListeners.add(listener);
    return () => { locationListeners.delete(listener); };
  },

  async supportsNotificationV2() {
    const { error } = await supabase.from('user_preferences')
      .select('notify_travel,notify_marketing,notification_timezone').limit(0);
    return !error;
  },

  async getMine(userId: string): Promise<UserPreferences> {
    const load = (fields: string) =>
      supabase.from('user_preferences').select(fields).eq('user_id', userId).maybeSingle();

    let fields = PREF_FIELDS;
    let result = await load(fields);
    for (let attempt = 0; attempt < 3 && result.error; attempt += 1) {
      const message = result.error.message || '';
      const next = /notify_travel|notify_marketing|notification_timezone/i.test(message)
        ? fields.replace(', notify_travel, notify_marketing, notification_timezone', '')
        : /push_personalization/i.test(message)
        ? fields.replace(', push_personalization', '')
        : /location_visibility/i.test(message)
          ? fields.replace(', location_visibility', '')
          : null;
      if (!next || next === fields) break;
      fields = next;
      result = await load(fields);
    }
    if (result.error) throw new Error(result.error.message || 'Impossible de charger les préférences');
    if (result.data) return normalizePrefs(result.data as unknown as Record<string, unknown>, userId);
    return {
      user_id: userId, ...DEFAULT_PREFERENCES,
      ...(fields.includes('notify_travel') ? {
        notify_travel: false, notify_marketing: false, notification_timezone: 'Europe/Paris',
      } : {}),
    };
  },

  async updateMine(userId: string, patch: Partial<Omit<UserPreferences, 'user_id'>>, source?: 'onboarding' | 'settings'): Promise<void> {
    const write = (body: Partial<Omit<UserPreferences, 'user_id'>>) => {
      const query = supabase.from('user_preferences').upsert(
        {
          user_id: userId,
          ...body,
          updated_at: new Date().toISOString(),
        } as never,
        { onConflict: 'user_id' },
      );
      if (source && ('notify_travel' in body || 'notify_marketing' in body || 'notify_proximity_live' in body)) {
        const version = Constants.expoConfig?.version ?? 'unknown';
        const app = /^[a-zA-Z0-9.+_-]{1,40}$/.test(version) ? version : 'unknown';
        // Bump the notice version whenever the corresponding disclosures change.
        query.setHeader('X-Client-Info', `ml-consent/${source}/1.0/${app}`);
      }
      return query;
    };

    let body = patch;
    let { error } = await write(body);
    if (error && /push_personalization/i.test(error.message || '') && 'push_personalization' in body) {
      const rest = { ...body };
      delete rest.push_personalization;
      body = rest;
      ({ error } = await write(body));
    }
    if (error) throw new Error(error.message || 'Impossible de mettre à jour les préférences');
    if ('notify_travel' in patch || 'notify_event_nearby' in patch || 'notify_proximity_live' in patch) {
      locationListeners.forEach((listener) => listener(userId));
    }
  },

  /**
   * Saves the onboarding questionnaire and copies it onto the live notify_* toggles.
   * A missing snapshot column still leaves those toggles in place.
   */
  async savePushPersonalization(userId: string, answers: PushPersonalizationAnswers): Promise<void> {
    await PreferencesService.updateMine(userId, preferencePatchFromPushPolicy(answers));
  },
};
