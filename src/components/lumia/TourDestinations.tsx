import { TourTap } from './TourTap';
import React, { useEffect, useState } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { Bell, LayoutGrid, RotateCcw, Sparkles, User } from 'lucide-react-native';
import { AccountLinks, DrawerLink } from '@/components/navigation/AccountControls';
import { InboxRow, INBOX_FILTER_OPTIONS } from '@/components/notifications/InboxRow';
import { AvatarPresetPicker } from '@/components/onboarding/AvatarPresetPicker';
import { ProfileIdentityCard } from '@/components/profile/ProfileIdentityCard';
import { SettingsRow, SettingsSectionCard } from '@/components/settings/SettingsSectionCard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SlidingSegmentedControl } from '@/components/ui/SlidingSegmentedControl';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { features } from '@/config/features';
import { encodePresetAvatarUrl } from '@/constants/avatar-presets';
import { LUMIA_AVATAR_LOCAL, LUMIA_CHAT_WELCOME, LUMIA_NAME } from '@/constants/lumia';
import { colors, typography } from '@/constants/theme';
import { chatBubbleStyles as bubble, LumiaComposer } from './LumiaComposer';
import { type DemoAccount } from './TourControls';

const noop = () => {};
type Motion = { clock: Animated.Value; still: boolean };

export function Reveal({ clock, at = 1020, children, drawer = false }: React.PropsWithChildren<{
  clock: Animated.Value; at?: number; drawer?: boolean;
}>) {
  const progress = clock.interpolate({ inputRange: [at, at + 490], outputRange: [0, 1], extrapolate: 'clamp' });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, {
      opacity: progress, backgroundColor: drawer ? 'rgba(0,20,15,.36)' : colors.brand.page,
    }]}>
      <Animated.View style={[drawer ? styles.drawer : styles.page, {
        transform: [{ translateX: Animated.multiply(Animated.subtract(1, progress), drawer ? 320 : 95) }],
      }]}>{children}</Animated.View>
    </Animated.View>
  );
}

export function Header({ title }: { title: string }) {
  return <ScreenHeader title={title} onBack={noop} style={{ paddingTop: 0 }} />;
}

export function Menu({ clock, still, name, avatarUrl, dashboard, personal }: Motion & DemoAccount) {
  const zoom = clock.interpolate({ inputRange: [1550, 2110, 2660, 3110], outputRange: [1, 1.12, 1.12, 1], extrapolate: 'clamp' });
  return <>
    <Reveal clock={clock} drawer>
      <Animated.View style={{ transform: [{ scale: zoom }], gap: 8 }}>
        <UserAvatar uri={avatarUrl} name={name} size={64} />
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.label}>Compte connecté</Text>
        <Text style={styles.section}>DÉCOUVERTE</Text>
        <DrawerLink icon="user" label="Mon profil" active onPress={noop} />
        {features.socialPeers && <>
          <DrawerLink icon="mail" label="Messages" onPress={noop} />
          <DrawerLink icon="users" label="Membres" onPress={noop} />
        </>}
        <View>
          <AccountLinks unreadNotifications={2} onSettings={noop} onNotifications={noop} />
          {!still && <View style={styles.settingsTap}><TourTap clock={clock} start={1950} /></View>}
        </View>
        {personal && <>
          <Text style={styles.section}>ACTIVITÉ</Text>
          <DrawerLink icon="calendar" label="Mon agenda" onPress={noop} />
          <DrawerLink icon="proposals" label="Mes propositions" onPress={noop} />
        </>}
      </Animated.View>
    </Reveal>
    <Reveal clock={clock} at={3000}>
      <Header title="Paramètres" />
      <View style={styles.content}>
        {dashboard && <SettingsSectionCard title="Accueil" icon={LayoutGrid}>
          <SettingsRow label="Personnaliser mon accueil" icon={LayoutGrid} onPress={noop} />
        </SettingsSectionCard>}
        <SettingsSectionCard title="Compte" icon={User} description="Gérer les informations visibles sur votre profil.">
          <SettingsRow label="Modifier le profil" icon={User} onPress={noop} />
          <SettingsRow label="Rejouer le tour Lumia" icon={Sparkles} onPress={noop} />
          <SettingsRow label="Revoir la config du profil" icon={RotateCcw} onPress={noop} />
        </SettingsSectionCard>
        <SettingsSectionCard title="Notifications & préférences" icon={Bell}>
          <SettingsRow label="Gérer les notifications et les thèmes" icon={Bell} onPress={noop} />
        </SettingsSectionCard>
      </View>
    </Reveal>
  </>;
}

export function Profile({ clock, still, name, avatarUrl }: Motion & DemoAccount) {
  return <>
    <Reveal clock={clock}>
      <Header title="Mon profil" />
      <View style={styles.content}>
        <ProfileIdentityCard width={400} profile={{ display_name: name, city: 'Fontoy', avatar_url: avatarUrl }}
          onCoverError={noop} followCounts={{ followers: 0, following: 3 }} onFollows={noop} edit={noop} invite={noop} />
        {!still && <View style={styles.avatarTap}><TourTap clock={clock} start={2050} /></View>}
      </View>
    </Reveal>
    <Reveal clock={clock} at={3020}>
      <Header title="Modifier le profil" />
      <View style={styles.content}>
        <View style={styles.center}><UserAvatar uri={avatarUrl} name={name} size={120} /></View>
        <Text style={styles.label}>Créez votre avatar, choisissez un portrait ou une photo.</Text>
        <AvatarPresetPicker selectedUrl={avatarUrl ?? null} onSelectPreset={noop} onPressPhoto={noop} />
      </View>
    </Reveal>
  </>;
}

const question = 'Que faire ce week-end ?';
export function Chat({ clock, still }: Motion) {
  const [draft, setDraft] = useState(still ? question : '');
  useEffect(() => {
    if (still) return;
    const timers = Array.from(question, (_, i) => setTimeout(() => setDraft(question.slice(0, i + 1)), 1820 + i * 75));
    return () => timers.forEach(clearTimeout);
  }, [still]);
  return <Reveal clock={clock}>
    <Header title={LUMIA_NAME} />
    <View style={styles.content}>
      <View style={[bubble.bubble, bubble.bubbleLumia]}>
        <View style={bubble.lumiaTag}>
          <Image source={LUMIA_AVATAR_LOCAL} style={bubble.lumiaTagAvatar} />
          <Text style={bubble.lumiaTagText}>{LUMIA_NAME}</Text>
        </View>
        <Text style={bubble.bubbleText}>{LUMIA_CHAT_WELCOME}</Text>
      </View>
    </View>
    <View style={{ flex: 1 }} />
    <View style={styles.content}>
      <LumiaComposer draft={draft} setDraft={noop} busy={false} exhausted={false} send={noop} />
    </View>
  </Reveal>;
}

export function Inbox({ clock }: Pick<Motion, 'clock'>) {
  return <Reveal clock={clock}>
    <Header title="Notifications" />
    <View style={styles.content}>
      <SlidingSegmentedControl options={INBOX_FILTER_OPTIONS} value="all" onChange={noop} />
      <InboxRow read={false} onPress={noop} accessibilityLabel="Jazz au jardin" uri={null} categorySlug="fetes-animations"
        type="event_soon" copy={{ headline: 'Jazz au jardin', supporting: 'commence bientôt' }} relative="5 min" />
      {features.socialPeers && <InboxRow read={false} onPress={noop} accessibilityLabel="Léa" uri={encodePresetAvatarUrl('sauge')}
        categorySlug={null} type="social_follow" copy={{ headline: 'Léa', supporting: 'vous suit désormais' }} relative="1 h" />}
    </View>
  </Reveal>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.brand.page },
  drawer: { flex: 1, alignSelf: 'flex-end', width: '79%', backgroundColor: colors.brand.surface, padding: 22 },
  content: { padding: 16, gap: 14 },
  center: { alignItems: 'center' },
  name: { ...typography.h4, color: colors.brand.ink },
  section: { ...typography.label, color: colors.brand.textSecondary, marginTop: 10 },
  label: { ...typography.body, color: colors.brand.forest },
  avatarTap: { position: 'absolute', top: 148, left: 80 },
  settingsTap: { position: 'absolute', top: 52, left: '50%' },
});
