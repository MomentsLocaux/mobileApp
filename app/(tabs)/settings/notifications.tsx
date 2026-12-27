import {
  Bell,
  CalendarClock,
  Gift,
  Info,
  Navigation,
  Sparkles,
  Users,
} from 'lucide-react-native';
import { HeartIcon, LocationIcon } from '@/components/ui/ActionIcons';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import Toast from 'react-native-toast-message';
import { SettingsLayout } from '@/components/settings/SettingsLayout';
import { SettingsRow, SettingsSectionCard } from '@/components/settings/SettingsSectionCard';
import { borderRadius, colors, spacing, typography } from '@/constants/theme';
import { CATEGORY_VISUAL_SLUGS, type CategoryVisualSlug } from '@/constants/category-visuals';
import { features } from '@/config/features';
import { requestProximityLocationPermissions } from '@/hooks/useProximityAlerts';
import {
  DEFAULT_PREFERENCES,
  type NotifyFrequency,
  PreferencesService,
  THEME_CHIP_LABELS,
  type UserPreferences,
} from '@/services/preferences.service';
import { describePushPersonalization } from '@/utils/push-personalization';
import { cancelSettingsTourReminder } from '@/services/settings-tour-reminder.service';
import { ProximityAlertService } from '@/services/proximity-alert.service';
import {
  registerForPushNotificationsAsync,
  requestNotificationPermission,
} from '@/services/push.service';
import {
  startProximityBackgroundAlerts,
} from '@/tasks/proximity-location';
import { useAuthStore } from '@/state/auth';

const RADIUS_CHOICES = [5, 10, 25, 50, 100];
const DAILY_BUDGET_CHOICES = [1, 2, 3, 5];
const FREQUENCY_CHOICES: { value: NotifyFrequency; label: string }[] = [
  { value: 'daily', label: 'Quotidien' },
  { value: 'weekly', label: 'Hebdo' },
];

const QUIET_PRESETS: { label: string; start: string | null; end: string | null }[] = [
  { label: 'Off', start: null, end: null },
  { label: '22h–8h', start: '22:00:00', end: '08:00:00' },
  { label: '23h–7h', start: '23:00:00', end: '07:00:00' },
  { label: '21h–9h', start: '21:00:00', end: '09:00:00' },
];

function showProximityPermissionDialog() {
  const instructions = Platform.OS === 'android'
    ? 'Dans Autorisations, ouvrez Localisation et choisissez « Toujours autoriser ».'
    : 'Dans Localisation, choisissez « Toujours ».';
  Alert.alert(
    'Autoriser la localisation en arrière-plan ?',
    `Pour recevoir les alertes à proximité même quand l’application est fermée, Moments Locaux a besoin de votre position en arrière-plan. ${instructions} Revenez ensuite activer cette option.`,
    [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Ouvrir les réglages',
        onPress: async () => {
          try {
            await Linking.openSettings();
          } catch {
            Alert.alert(
              'Impossible d’ouvrir les réglages',
              `Ouvrez les réglages du téléphone et sélectionnez Moments Locaux. ${instructions}`,
            );
          }
        },
      },
    ],
  );
}

export default function NotificationsSettingsScreen() {
  const userId = useAuthStore((state) => state.user?.id);
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    if (!userId) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const data = await PreferencesService.getMine(userId);
        if (mounted) setPrefs(data);
      } catch {
        if (mounted) {
          setPrefs({ user_id: userId, ...DEFAULT_PREFERENCES });
          Toast.show({ type: 'error', text1: 'Impossible de charger les préférences' });
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [userId]);

  const persist = async (patch: Partial<Omit<UserPreferences, 'user_id'>>) => {
    if (!prefs || !userId) return;
    const previous = prefs;
    setPrefs({ ...prefs, ...patch });
    try {
      await PreferencesService.updateMine(userId, patch, 'settings');
    } catch {
      setPrefs(previous);
      Toast.show({ type: 'error', text1: 'Échec de la mise à jour' });
    }
  };

  const handlePushToggle = async (value: boolean) => {
    if (!value) {
      await persist({ push_enabled: false });
      await cancelSettingsTourReminder().catch(() => {
        Toast.show({ type: 'error', text1: 'Impossible d’annuler le rappel local' });
      });
      return;
    }
    const granted = await requestNotificationPermission();
    if (!granted) {
      Toast.show({
        type: 'info',
        text1: 'Notifications non autorisées',
        text2: 'Vous pouvez les activer dans les réglages du téléphone.',
      });
      return;
    }
    await persist({ push_enabled: true });
    if (userId) void registerForPushNotificationsAsync(userId);
  };

  const handleProximityLiveToggle = async (value: boolean) => {
    if (value) {
      const granted = await requestProximityLocationPermissions().catch(() => false);
      if (!granted) {
        showProximityPermissionDialog();
        return;
      }
      await persist({ notify_proximity_live: true });
      await ProximityAlertService.clearLocalThrottle();
      try {
        await startProximityBackgroundAlerts();
      } catch {
        Toast.show({
          type: 'info',
          text1: 'Build natif requis',
          text2: 'Les alertes à proximité nécessitent une build iOS/Android (pas Expo Go).',
        });
      }
      return;
    }

    await persist({ notify_proximity_live: false });
  };

  const toggleTheme = (slug: CategoryVisualSlug) => {
    if (!prefs) return;
    const current = new Set(prefs.preferred_category_slugs);
    if (current.has(slug)) current.delete(slug);
    else current.add(slug);
    void persist({ preferred_category_slugs: [...current] });
  };

  if (loading) {
    return (
      <SettingsLayout title="Notifications & préférences">
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand.secondary} />
        </View>
      </SettingsLayout>
    );
  }

  if (!prefs) {
    return (
      <SettingsLayout title="Notifications & préférences">
        <View style={styles.helper}>
          <Text style={styles.helperText}>Connectez-vous pour gérer vos notifications.</Text>
        </View>
      </SettingsLayout>
    );
  }

  const quietActive = QUIET_PRESETS.find(
    (p) => p.start === prefs.quiet_hours_start && p.end === prefs.quiet_hours_end,
  );

  const showFollowedCreator = features.eventCreate;
  const showRewards = features.gamification;
  const showSocial = features.socialPeers;

  const policySummary = prefs.push_personalization
    ? describePushPersonalization(prefs.push_personalization)
    : null;

  return (
    <SettingsLayout title="Notifications & préférences">
      {policySummary ? (
        <SettingsSectionCard
          title="Politique de notifications"
          description={policySummary.title}
          icon={Sparkles}
        >
          {policySummary.lines.map((line) => (
            <Text key={line} style={styles.policyLine}>
              {line}
            </Text>
          ))}
          <Text style={styles.infoText}>
            Les interrupteurs ci-dessous décident de ce qui part vraiment. Cette carte rappelle
            le choix fait à l’inscription.
          </Text>
        </SettingsSectionCard>
      ) : null}

      {/* 1. Push master + budget + quiet */}
      <SettingsSectionCard
        title="Notifications push"
        description="Recevez les alertes sur votre téléphone, sans être dérangé trop souvent."
        icon={Bell}
      >
        <SettingsRow
          label="Activer les notifications push"
          icon={Bell}
          noBorder
          right={
            <Switch
              value={prefs.push_enabled}
              onValueChange={(value) => void handlePushToggle(value)}
            />
          }
        />
        <ChoiceGroup label="Alertes par jour (max)">
          {DAILY_BUDGET_CHOICES.map((count) => (
            <Chip
              key={count}
              label={`${count}`}
              active={prefs.max_push_per_day === count}
              onPress={() => persist({ max_push_per_day: count })}
            />
          ))}
        </ChoiceGroup>
        <View style={styles.infoBox}>
          <Info size={16} color={colors.brand.secondary} />
          <Text style={styles.infoText}>
            Certaines alertes sont reportées. Les messages privés et les alertes prioritaires ne comptent pas dans ce plafond.
          </Text>
        </View>
        <ChoiceGroup label="Ne pas déranger">
          {QUIET_PRESETS.map((preset) => (
            <Chip
              key={preset.label}
              label={preset.label === 'Off' ? 'Désactivé' : preset.label}
              active={
                quietActive
                  ? quietActive.label === preset.label
                  : preset.start === null &&
                    prefs.quiet_hours_start === null &&
                    prefs.quiet_hours_end === null
              }
              onPress={() =>
                persist({
                  quiet_hours_start: preset.start,
                  quiet_hours_end: preset.end,
                })
              }
            />
          ))}
        </ChoiceGroup>
      </SettingsSectionCard>

      {/* 2. Local alerts + frequency */}
      <SettingsSectionCard
        title="Près de moi"
        description="Nouveaux moments dans votre rayon, ou quand vous vous en approchez."
        icon={LocationIcon}
      >
        <SettingsRow
          label="Nouveaux moments près de moi"
          icon={LocationIcon}
          noBorder
          right={
            <Switch value={prefs.notify_event_nearby} onValueChange={(value) => persist({ notify_event_nearby: value })} />
          }
        />

        {prefs.notify_event_nearby && (
          <>
            <View style={styles.infoBox}>
              <Info size={16} color={colors.brand.secondary} />
              <Text style={styles.infoText}>
                Nouveautés et sorties à venir autour du domicile choisi dans votre profil. Envoi à 18 h, heure de Paris.
              </Text>
            </View>
            {prefs.notify_travel !== undefined && <>
            <SettingsRow label="Adapter mes suggestions en déplacement" icon={Navigation}
              right={<Switch value={Boolean(prefs.notify_travel)} onValueChange={(value) => persist({ notify_travel: value })} />} />
            <Text style={styles.infoText}>Zone privée pendant 24 h, à l’ouverture et en arrière-plan si autorisé. Votre domicile reste inchangé.</Text>
            </>}
            <ChoiceGroup label="Rayon">
              {RADIUS_CHOICES.map((km) => (
                <Chip
                  key={km}
                  label={`${km} km`}
                  active={prefs.notify_radius_km === km}
                  onPress={() => persist({ notify_radius_km: km })}
                />
              ))}
            </ChoiceGroup>
            <ChoiceGroup label="Rythme de ces alertes">
              {FREQUENCY_CHOICES.map((option) => (
                <Chip
                  key={option.value}
                  label={option.value === 'daily' ? 'Chaque jour' : 'Chaque jeudi'}
                  active={prefs.notify_frequency === option.value}
                  onPress={() => persist({ notify_frequency: option.value })}
                />
              ))}
            </ChoiceGroup>
          </>
        )}

        <SettingsRow
          label="Moments en cours / bientôt près de moi"
          icon={Navigation}
          right={
            <Switch
              value={prefs.notify_proximity_live}
              onValueChange={handleProximityLiveToggle}
            />
          }
        />
        {prefs.notify_proximity_live && (
          <View style={styles.infoBox}>
            <Info size={16} color={colors.brand.secondary} />
            <Text style={styles.infoText}>
              Localisation en arrière-plan. Jusqu’à deux alertes par jour dans un rayon de 500 m, pour les sorties en cours ou dans les deux heures.
            </Text>
          </View>
        )}
      </SettingsSectionCard>

      {/* 3. Social & reminders */}
      <SettingsSectionCard
        title="Social & rappels"
        description="Activité autour de vous et rappels avant un moment."
        icon={HeartIcon}
      >
        {prefs.notify_marketing !== undefined && <SettingsRow label="Actualités et offres de Moments Locaux" icon={Sparkles}
          right={<Switch value={Boolean(prefs.notify_marketing)} onValueChange={(value) => persist({ notify_marketing: value })} />} />}
        <SettingsRow
          label="Rappels avant le début"
          icon={CalendarClock}
          noBorder={!showSocial && !showFollowedCreator && !showRewards}
          right={
            <Switch
              value={prefs.notify_event_reminders}
              onValueChange={(value) => persist({ notify_event_reminders: value })}
            />
          }
        />
        {showSocial ? (
          <SettingsRow
            label="Activité sociale (likes, nouveaux abonnés)"
            icon={HeartIcon}
            noBorder={!showFollowedCreator && !showRewards}
            right={
              <Switch
                value={prefs.notify_social}
                onValueChange={(value) => persist({ notify_social: value })}
              />
            }
          />
        ) : null}
        {showFollowedCreator ? (
          <SettingsRow
            label="Créateurs que je suis"
            icon={Users}
            noBorder={!showRewards}
            right={
              <Switch
                value={prefs.notify_followed_creator}
                onValueChange={(value) => persist({ notify_followed_creator: value })}
              />
            }
          />
        ) : null}
        {showRewards ? (
          <SettingsRow
            label="Récompenses et missions"
            icon={Gift}
            noBorder
            right={
              <Switch
                value={prefs.notify_rewards}
                onValueChange={(value) => persist({ notify_rewards: value })}
              />
            }
          />
        ) : null}
      </SettingsSectionCard>

      {/* 4. Themes */}
      <SettingsSectionCard
        title="Types d’événements"
        description="Les thèmes choisis à l’inscription. Sans choix, tout le rayon est proposé."
        icon={Sparkles}
      >
        <ChoiceGroup label="Thèmes qui vous intéressent" noBorder>
          {CATEGORY_VISUAL_SLUGS.map((slug) => (
            <Chip
              key={slug}
              label={THEME_CHIP_LABELS[slug]}
              active={prefs.preferred_category_slugs.includes(slug)}
              onPress={() => toggleTheme(slug)}
            />
          ))}
        </ChoiceGroup>
      </SettingsSectionCard>
    </SettingsLayout>
  );
}

function ChoiceGroup({
  label,
  children,
  noBorder,
}: {
  label: string;
  children: React.ReactNode;
  noBorder?: boolean;
}) {
  return (
    <View style={[styles.choiceGroup, noBorder && styles.choiceGroupNoBorder]}>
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
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  center: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  helper: {
    paddingHorizontal: spacing.md,
  },
  helperText: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  policyLine: {
    ...typography.bodySmall,
    color: colors.brand.text,
    paddingVertical: spacing.xs,
  },
  infoBox: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.brand.line,
  },
  infoText: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    flex: 1,
    flexShrink: 1,
    lineHeight: 18,
  },
  choiceGroup: {
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.1)',
    gap: spacing.sm,
  },
  choiceGroupNoBorder: {
    borderTopWidth: 0,
  },
  choiceLabel: {
    ...typography.body,
    color: colors.brand.text,
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'transparent',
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
  },
});
