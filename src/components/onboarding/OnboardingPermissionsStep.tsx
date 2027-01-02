import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { Check, Bell } from 'lucide-react-native';
import { OnboardingPreview } from './OnboardingPanels';
import { BrandIcon, type BrandIconName } from '@/components/ui/BrandIcon';
import { features } from '@/config/features';
import { borderRadius, colors, minimumTouchTarget, spacing, typography } from '@/constants/theme';
import { onboardingPreferences, type GrantState, type PhoneAccess, type OnboardingAlertPack } from '@/utils/onboarding';
import type { PushPersonalizationAnswers } from '@/utils/push-personalization';
import {
  type NotifyFrequency,
  PreferencesService,
} from '@/services/preferences.service';
import { showProximityPermissionDialog } from '@/utils/proximity-permission-dialog';
import { ProximityAlertService } from '@/services/proximity-alert.service';
import {
  registerForPushNotificationsAsync,
  requestNotificationPermission,
} from '@/services/push.service';
import { haptics } from '@/utils/haptics';

export type { OnboardingAlertPack } from '@/utils/onboarding';

export const DEFAULT_ONBOARDING_ALERT_PACK: OnboardingAlertPack = {
  radiusKm: 25,
  frequency: 'weekly',
  maxPerDay: 3,
  quietStart: '22:00:00',
  quietEnd: '08:00:00',
  travel: false,
  marketing: false,
  proximityLive: false,
  social: true,
  push: false,
};

const RADIUS_CHOICES = [5, 10, 25, 50, 100];
const DAILY_BUDGET_CHOICES = [1, 2, 3, 5];
const FREQUENCY_CHOICES: { value: NotifyFrequency; label: string }[] = [
  { value: 'daily', label: 'Chaque jour à 18 h' },
  { value: 'weekly', label: 'Jeudi à 18 h' },
];
const QUIET_PRESETS: { label: string; start: string | null; end: string | null }[] = [
  { label: 'Désactivé', start: null, end: null },
  { label: '22h–8h', start: '22:00:00', end: '08:00:00' },
  { label: '23h–7h', start: '23:00:00', end: '07:00:00' },
  { label: '21h–9h', start: '21:00:00', end: '09:00:00' },
];

const hourLabel = (value: string) => String(Number(value.slice(0, 2)));

export function onboardingPackLines(pack: OnboardingAlertPack, local: boolean): string[] {
  const rhythm = pack.frequency === 'daily' ? 'chaque jour à 18 h' : 'le jeudi à 18 h';
  const alerts = pack.maxPerDay > 1 ? 'alertes' : 'alerte';
  const limit = `${pack.maxPerDay}\u00a0${alerts}/jour max`;
  const budget = pack.quietStart && pack.quietEnd
    ? `${limit} · Pause\u00a0${hourLabel(pack.quietStart)}h\u2060–\u2060${hourLabel(pack.quietEnd)}h`
    : `${limit} · Nuit incluse`;
  return local ? [`Nouveaux moments à ${pack.radiusKm} km, ${rhythm}`, budget] : [budget];
}

const fromStatus = (status: string | undefined): GrantState => {
  if (status === 'granted') return 'granted';
  if (status === 'denied') return 'denied';
  return 'undetermined';
};

const statusLabel: Record<GrantState, string> = {
  granted: 'Autorisé',
  denied: 'Refusé',
  undetermined: 'Pas encore demandé',
  unavailable: 'Indisponible sur cet appareil',
};

const unavailable: PhoneAccess = { notifications: 'unavailable', location: 'unavailable', background: 'unavailable' };

export async function readPhonePermissions(): Promise<PhoneAccess> {
  if (Platform.OS === 'web') return unavailable;
  const [notifications, location, background] = await Promise.allSettled([
    Notifications.getPermissionsAsync(), Location.getForegroundPermissionsAsync(), Location.getBackgroundPermissionsAsync(),
  ]);
  return {
    notifications: notifications.status === 'fulfilled' ? fromStatus(notifications.value.status) : 'unavailable',
    location: location.status === 'fulfilled' ? fromStatus(location.value.status) : 'unavailable',
    background: background.status === 'fulfilled' ? fromStatus(background.value.status) : 'unavailable',
  };
}

export function usePhoneAccess() {
  const [phone, setPhone] = useState(unavailable);
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    const current = await readPhonePermissions();
    setPhone(current);
    return current;
  }, []);
  useEffect(() => {
    void refresh();
    const sub = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    return () => sub.remove();
  }, [refresh]);

  const ask = async (key: keyof PhoneAccess) => {
    setBusy(true);
    try {
      if (key === 'background') {
        if (phone.background !== 'denied') await Location.requestBackgroundPermissionsAsync();
      } else if (phone[key] === 'denied') await Linking.openSettings();
      else if (key === 'notifications') await requestNotificationPermission();
      else if (key === 'location') await Location.requestForegroundPermissionsAsync();
    } catch (error) {
      console.warn('Permission unavailable', error);
    } finally {
      const current = await refresh();
      setBusy(false);
      if (key === 'background' && current.background === 'denied') {
        showProximityPermissionDialog('onboarding');
      }
    }
  };
  return { phone, busy, ask };
}

export async function applyOnboardingPermissionPack(
  userId: string, pack: OnboardingAlertPack, answers: PushPersonalizationAnswers, themes?: string[],
) {
  const patch = onboardingPreferences(answers, pack, await readPhonePermissions());
  await PreferencesService.updateMine(userId, {
    ...patch, ...(themes ? { preferred_category_slugs: themes } : {}),
  }, 'onboarding');
  if (Platform.OS === 'web') return;
  if (patch.push_enabled) await registerForPushNotificationsAsync(userId);
  // The root useProximityAlerts listener reconciles the shared travel/proximity task.
  if (patch.notify_proximity_live) await ProximityAlertService.clearLocalThrottle();
}

type Props = {
  pack: OnboardingAlertPack;
  onChange: (pack: OnboardingAlertPack) => void;
  local: boolean;
};

type Access = ReturnType<typeof usePhoneAccess>;

export function PermissionAction({ access, kind }: { access: Access; kind: keyof PhoneAccess }) {
  const status = access.phone[kind];
  const actionLabel = status !== 'denied' ? 'Autoriser'
    : kind === 'background' ? 'Finaliser l’activation' : 'Ouvrir les réglages';
  if (Platform.OS === 'web') return null;
  const [title, reason] = {
    location: ['Position pendant l’usage', 'Centre la carte autour de toi. Tu peux aussi garder ta ville.'],
    notifications: ['Notifications', 'Reçois les alertes choisies sur cet appareil.'],
    background: ['Position en arrière-plan', 'Pour les sorties à moins de 500 m, même quand l’application est fermée.'],
  }[kind];
  return <View style={styles.summary}>
    <PhoneRow icon={kind === 'notifications' ? 'bell' : 'pin'} title={title} reason={reason} status={status} />
    {status !== 'granted' && status !== 'unavailable' && <Pressable style={styles.action} disabled={access.busy}
      accessibilityRole="button" accessibilityLabel={actionLabel + ' · ' + title} onPress={() => void access.ask(kind)}>
      {access.busy ? <ActivityIndicator /> : <Text style={styles.actionLabel}>
        {actionLabel}
      </Text>}
    </Pressable>}
  </View>;
}

export function AlertOptions({ pack, onChange, local }: Props) {
  const options: [keyof Pick<OnboardingAlertPack, 'social' | 'proximityLive' | 'travel' | 'marketing'>, string, string, boolean][] = [
    ['social', 'Vie de mon profil', 'Nouveaux abonnés et mentions « J’aime ».', features.socialPeers],
    ['proximityLive', 'Quand je passe à côté', 'Sorties à moins de 500 m, en cours ou dans les deux heures. Position en arrière-plan requise.', local && Platform.OS !== 'web'],
    ['travel', 'En déplacement', 'Sorties du séjour dans le récap. Zone privée conservée 24 h, actualisée à l’ouverture et en arrière-plan si déjà autorisé. Ton domicile reste inchangé.', local && !!pack.supportsV2],
    ['marketing', 'Actualités de Moments Locaux', 'Nouveautés et sélections promotionnelles de l’équipe.', !!pack.supportsV2],
  ];
  return <View style={styles.wrap}>{options.map(([key, title, reason, visible]) => visible && (
    <View key={key} style={styles.proximity}>
      <View style={styles.proximityCopy}>
        <Text style={styles.rowTitle}>{title}</Text><Text style={styles.reason}>{reason}</Text>
      </View>
      <Switch accessibilityLabel={title} value={pack[key]} onValueChange={value => onChange({ ...pack, [key]: value })}
        trackColor={{ true: colors.brand.secondary }} />
    </View>
  ))}</View>;
}

export function OnboardingPermissionsStep({ pack, onChange, local, access }: Props & { access: Access }) {
  const patch = (next: Partial<OnboardingAlertPack>) => {
    haptics.selection();
    onChange({ ...pack, ...next });
  };
  const proximity = local && pack.proximityLive && pack.push && access.phone.notifications === 'granted';
  return (
    <View style={styles.wrap}>
      <Text style={styles.title} accessibilityRole="header">À ton rythme</Text>
      <OnboardingPreview
        title={local ? (pack.frequency === 'daily' ? 'Chaque jour à 18 h' : 'Le jeudi à 18 h') : 'L’essentiel'}
        detail={onboardingPackLines(pack, local).slice(-1)[0]}
      >
        <Bell color={colors.primary[100]} size={28} />
      </OnboardingPreview>
      <View style={styles.adjustPanel}>
        {local && <>
          <ChoiceGroup label="Rayon">
            {RADIUS_CHOICES.map((km) => (
              <Chip
                key={km}
                label={`${km} km`}
                active={pack.radiusKm === km}
                onPress={() => patch({ radiusKm: km })}
              />
            ))}
          </ChoiceGroup>
          <ChoiceGroup label="Récapitulatif · heure de Paris">
            {FREQUENCY_CHOICES.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                active={pack.frequency === option.value}
                onPress={() => patch({ frequency: option.value })}
              />
            ))}
          </ChoiceGroup>
        </>}
          <ChoiceGroup label="La nuit">
            {QUIET_PRESETS.map((preset) => (
              <Chip
                key={preset.label}
                label={preset.label}
                active={pack.quietStart === preset.start && pack.quietEnd === preset.end}
                onPress={() => patch({ quietStart: preset.start, quietEnd: preset.end })}
              />
            ))}
          </ChoiceGroup>
          <ChoiceGroup label="Alertes par jour">
            {DAILY_BUDGET_CHOICES.map((count) => (
              <Chip
                key={count}
                label={`${count}`}
                active={pack.maxPerDay === count}
                onPress={() => patch({ maxPerDay: count })}
              />
            ))}
          </ChoiceGroup>
      </View>
      {Platform.OS !== 'web' && <>
        <ChoiceGroup label="Recevoir les notifications sur ce téléphone ?">
          <Chip label="Oui" active={pack.push} onPress={() => patch({ push: true })} />
          <Chip label="Pas maintenant" active={!pack.push} onPress={() => patch({ push: false })} />
        </ChoiceGroup>
        {pack.push && <PermissionAction access={access} kind="notifications" />}
        {proximity && <PermissionAction access={access} kind={access.phone.location === 'granted' ? 'background' : 'location'} />}
        {!pack.push && <Text style={styles.note}>Tes préférences seront conservées sans activer les notifications.</Text>}
      </>}
    </View>
  );
}

function PhoneRow({
  icon,
  title,
  reason,
  status,
}: {
  icon: BrandIconName;
  title: string;
  reason: string;
  status: GrantState;
}) {
  const settled = status === 'granted';
  return (
    <View style={styles.row}>
      <View style={styles.iconWrap}>
        <BrandIcon name={icon} size={28} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.reason}>{reason}</Text>
        <Text style={[styles.status, settled && styles.statusGranted]}>{statusLabel[status]}</Text>
      </View>
      {settled ? <Check size={18} color={colors.brand.secondary} strokeWidth={2.4} /> : null}
    </View>
  );
}

function ChoiceGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.choiceGroup}>
      <Text style={styles.choiceLabel}>{label}</Text>
      <View style={styles.chipRow}>{children}</View>
    </View>
  );
}

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.md,
  },
  summary: { gap: spacing.sm, padding: spacing.md, borderRadius: borderRadius.lg, backgroundColor: colors.brand.surfaceMuted },
  title: {
    ...typography.h2,
    letterSpacing: -1.1,
    color: colors.brand.text,
  },
  row: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.brand.line,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    ...typography.h6,
    color: colors.brand.text,
  },
  reason: {
    ...typography.bodySmall,
    lineHeight: 21,
    color: colors.brand.textSecondary,
  },
  status: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    marginTop: 2,
  },
  statusGranted: {
    color: colors.brand.text,
  },
  action: {
    minHeight: minimumTouchTarget,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.brand.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.surface,
  },
  actionLabel: {
    ...typography.label,
    color: colors.brand.text,
  },
  adjustPanel: {
    gap: spacing.md,
  },
  choiceGroup: {
    gap: spacing.sm,
  },
  choiceLabel: {
    ...typography.label,
    color: colors.brand.text,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.brand.line,
    backgroundColor: colors.brand.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
  },
  chipText: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.brand.primary,
    fontWeight: '700',
  },
  proximity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.brand.line,
  },
  proximityCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  note: {
    ...typography.bodySmall,
    color: colors.brand.textSecondary,
    lineHeight: 20,
  },
});
