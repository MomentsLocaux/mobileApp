import React, { useEffect, useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  LayoutGrid,
  User,
  Bell,
  Lock,
  FileText,
  Trash2,
  Info,
  Cookie,
  BookOpenCheck,
  Compass,
  RotateCcw,
  PlusCircle,
  Sparkles,
  ShieldCheck,
  Download,
  Activity,
  Megaphone,
} from 'lucide-react-native';
import { LocationIcon } from '@/components/ui/ActionIcons';
import Toast from 'react-native-toast-message';
import { features, homeDashboardEnabled } from '@/config/features';
import { useAccountIdentity } from '@/hooks/useAccountIdentity';
import { SettingsLayout } from '@/components/settings/SettingsLayout';
import { SettingsSectionCard, SettingsRow } from '@/components/settings/SettingsSectionCard';
import { AnalyticsService } from '@/services/analytics.service';
import { reopenAdsPrivacyOptions } from '@/services/ads.service';
import { colors } from '@/constants/theme';
import { useLumiaTourStore } from '@/store/lumiaTourStore';

export default function SettingsScreen() {
  const router = useRouter();
  const { enableCreation, savingMode, showModeSwitch, canOptInToCreation } =
    useAccountIdentity();

  const requestLumiaReplay = useLumiaTourStore((s) => s.requestReplay);
  const [usageMeasures, setUsageMeasures] = useState(true);

  useEffect(() => {
    void AnalyticsService.isOptedOut().then((optedOut) => setUsageMeasures(!optedOut));
  }, []);

  const handleUsageMeasures = (enabled: boolean) => {
    setUsageMeasures(enabled);
    void AnalyticsService.setOptOut(!enabled);
  };

  const handleReplayOnboarding = () => {
    Alert.alert(
      'Revoir la config du profil',
      'Vous allez revoir les étapes de configuration du profil. Vous pourrez quitter à tout moment.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Rejouer',
          onPress: () => router.push('/onboarding?replay=1' as any),
        },
      ],
    );
  };

  const handleReplayLumiaTour = () => {
    Alert.alert(
      'Rejouer le tour Lumia',
      'Lumia te guide sur l’accueil et dans Recherche, en liste et sur la carte. Tu peux passer le tour à tout moment.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Rejouer',
          onPress: () => {
            requestLumiaReplay();
            router.replace('/(tabs)' as any);
          },
        },
      ],
    );
  };
  const handleEnableCreation = () => {
    Alert.alert(
      'Activer la création',
      'Vous resterez Découvreur, avec la possibilité de publier des moments. Un switch Découvreur / Créateur apparaîtra sur votre profil.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Activer',
          onPress: async () => {
            const result = await enableCreation();
            if (result.ok) {
              Toast.show({
                type: 'success',
                text1: 'Création activée',
                text2: 'Passez en mode Créateur depuis votre profil pour publier.',
              });
              router.push('/(tabs)/profile' as any);
            } else {
              const detail =
                result.reason === 'invite'
                  ? 'Compte invité : créez un compte Particulier.'
                  : result.reason === 'not_particulier'
                    ? 'Réservé aux comptes Particulier.'
                    : 'Réessayez dans un instant.';
              Toast.show({
                type: 'error',
                text1: 'Impossible d’activer',
                text2: detail,
              });
            }
          },
        },
      ],
    );
  };

  return (
    <SettingsLayout title="Paramètres">
      {homeDashboardEnabled && (
        <SettingsSectionCard title="Accueil" icon={LayoutGrid}>
          <SettingsRow label="Personnaliser mon accueil" icon={LayoutGrid}
            onPress={() => router.push('/settings/home' as never)} noBorder />
        </SettingsSectionCard>
      )}
      <SettingsSectionCard
        title="Compte"
        icon={User}
        description="Gérer les informations visibles sur votre profil."
      >
        <SettingsRow
          label="Modifier le profil"
          icon={User}
          onPress={() => router.push('/profile/edit' as any)}
          noBorder
        />
        {features.eventCreate && canOptInToCreation ? (
          <SettingsRow
            label={savingMode ? 'Activation…' : 'Activer la création de moments'}
            icon={PlusCircle}
            onPress={savingMode ? undefined : handleEnableCreation}
            disabled={savingMode}
          />
        ) : null}
        {features.eventCreate && showModeSwitch ? (
          <SettingsRow
            label="Changer de mode (Découvreur / Créateur)"
            icon={Compass}
            onPress={() => router.push('/(tabs)/profile' as any)}
          />
        ) : null}
        <SettingsRow
          label="Rejouer le tour Lumia"
          icon={Sparkles}
          onPress={handleReplayLumiaTour}
        />
        <SettingsRow
          label="Revoir la config du profil"
          icon={RotateCcw}
          onPress={handleReplayOnboarding}
        />
      </SettingsSectionCard>

      <SettingsSectionCard title="Notifications & préférences" icon={Bell}>
        <SettingsRow
          label="Gérer les notifications et les thèmes"
          icon={Bell}
          onPress={() => router.push('/settings/notifications' as any)}
          noBorder
        />
      </SettingsSectionCard>

      <SettingsSectionCard
        title="Autorisations"
        icon={ShieldCheck}
        description="Consulter et modifier les accès accordés à Moments Locaux."
      >
        <SettingsRow
          label="Gérer les autorisations de l’application"
          icon={ShieldCheck}
          onPress={() => router.push('/settings/permissions' as any)}
          noBorder
        />
      </SettingsSectionCard>

      <SettingsSectionCard title="Confidentialité & données" icon={Lock} accent>
        <SettingsRow
          label="Mesures d'usage"
          icon={Activity}
          showChevron={false}
          noBorder
          right={
            <Switch
              accessibilityLabel="Mesures d'usage"
              value={usageMeasures}
              onValueChange={handleUsageMeasures}
              trackColor={{ false: colors.neutral[300], true: 'rgba(124, 181, 24, 0.55)' }}
              thumbColor={usageMeasures ? colors.brand.secondary : colors.neutral[100]}
            />
          }
        />
        <SettingsRow
          label="Politique de confidentialité"
          icon={FileText}
          onPress={() => router.push('/settings/privacy/policy' as any)}
        />
        {features.ads ? (
          <SettingsRow
            label="Publicités"
            icon={Megaphone}
            onPress={() => {
              void reopenAdsPrivacyOptions().catch(() => {
                Alert.alert(
                  'Publicités',
                  'Le choix publicitaire sera disponible après la prochaine mise à jour de l’application.',
                );
              });
            }}
          />
        ) : null}
        <SettingsRow
          label="Visibilité du profil"
          icon={Lock}
          onPress={() => router.push('/settings/privacy/profile' as any)}
        />
        <SettingsRow
          label="Visibilité de ma position"
          icon={LocationIcon}
          onPress={() => router.push('/settings/privacy/location' as any)}
        />
        <SettingsRow
          label="Exporter mes données"
          icon={Download}
          onPress={() => router.push('/settings/privacy/export' as any)}
        />
        <SettingsRow
          label="Supprimer mon compte"
          icon={Trash2}
          onPress={() => router.push('/settings/privacy/delete' as any)}
          danger
        />
      </SettingsSectionCard>

      <SettingsSectionCard title="Informations légales" icon={Info}>
        <SettingsRow
          label="Conditions Générales d’Utilisation"
          icon={BookOpenCheck}
          onPress={() => router.push('/settings/legal/cgu' as any)}
          noBorder
        />
        <SettingsRow
          label="Mentions légales"
          icon={Info}
          onPress={() => router.push('/settings/legal/mentions' as any)}
        />
        <SettingsRow
          label="Cookies et traceurs"
          icon={Cookie}
          onPress={() => router.push('/settings/legal/cookies' as any)}
        />
      </SettingsSectionCard>
      <View />
    </SettingsLayout>
  );
}
