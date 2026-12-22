import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { UserPlus, Sparkles, Lightbulb, Pencil, ChevronRight, LogOut, type LucideIcon } from 'lucide-react-native';
import { SettingsIcon, DateIcon, LocationIcon, AgendaIcon } from '@/components/ui/ActionIcons';
import { features } from '@/config/features';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { IdentityAppBackground } from '@/components/identity/IdentityAppBackground';
import { useAuth } from '../../src/hooks';
import { colors, spacing, typography, shadows } from '../../src/constants/theme';
import { getProfileIdentityLabel } from '../../src/utils/roleHelpers';
import { GuestGateModal } from '../../src/components/auth/GuestGateModal';
import { ModeSwitch } from '@/components/identity/ModeSwitch';
import { useAccountIdentity } from '@/hooks/useAccountIdentity';
import { useEventPublishSurfaces } from '@/hooks/useEventPublishSurfaces';
import { prefetchMySuggestionHistory } from '@/services/suggestion-history.service';
import { CommunityService } from '@/services/community.service';
import { SIGN_OUT_CHOICE, signOutModeForChoice } from '@/constants/sign-out-choice';
import { promptSignOutChoice } from '@/utils/prompt-sign-out-choice';

export default function ProfileScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { profile, signOut, fullSignOut, session } = useAuth();
  const {
    showModeSwitch,
    activeMode,
    savingMode,
    setActiveMode,
    accent,
    accountKind,
  } = useAccountIdentity();
  const { showPosterSuggestDrawer, showMyEvents, showMySuggestions, routes } = useEventPublishSurfaces();
  const isProfessionnelAccount = accountKind === 'professionnel';
  const isGuest = !session;
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const [followCounts, setFollowCounts] = useState({ followers: 0, following: 0 });

  useEffect(() => {
    if (!profile?.id || isGuest) return;
    prefetchMySuggestionHistory(profile.id);
  }, [isGuest, profile?.id]);

  useFocusEffect(
    useCallback(() => {
      if (!profile?.id || isGuest || !features.socialPeers) return;
      let cancelled = false;
      void CommunityService.getMember(profile.id)
        .then((member) => {
          if (cancelled || !member) return;
          setFollowCounts({
            followers: member.followers_count || 0,
            following: member.following_count || 0,
          });
        })
        .catch((error) => {
          console.warn('load my follow counts', error);
        });
      return () => {
        cancelled = true;
      };
    }, [isGuest, profile?.id]),
  );

  const handleSignOut = () => {
    promptSignOutChoice((choice) => {
      void (async () => {
        const ok =
          signOutModeForChoice(choice) === 'full' ? await fullSignOut() : await signOut();
        if (!ok) return;
        router.replace('/auth/login');
      })();
    });
  };

  const handleForgetDevice = () => {
    Alert.alert(SIGN_OUT_CHOICE.forgetDevice, SIGN_OUT_CHOICE.message, [
      { text: SIGN_OUT_CHOICE.cancel, style: 'cancel' },
      {
        text: SIGN_OUT_CHOICE.forgetDevice,
        style: 'destructive',
        onPress: async () => {
          const ok = await fullSignOut();
          if (!ok) return;
          router.replace('/auth/login');
        },
      },
    ]);
  };

  const handleViewMySuggestions = () => {
    router.push('/profile/my-suggestions' as any);
  };

  const handleViewMyEvents = () => {
    router.push('/profile/my-events' as any);
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(tabs)/map' as any);
  };

  if (isGuest) {
    return (
      <View style={styles.container}>
        <IdentityAppBackground />
        <GuestGateModal
          visible
          title="Accéder à ton profil"
          onClose={() => router.replace('/(tabs)/map')}
          onSignUp={() => router.replace('/auth/register' as any)}
          onSignIn={() => router.replace('/auth/login' as any)}
        />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.container}>
        <IdentityAppBackground />
        <View style={styles.fallback}>
          <ActivityIndicator size="large" color={accent.accent} />
          <Text style={styles.loadingText}>Chargement du profil...</Text>
        </View>
      </View>
    );
  }

  const accountLabel = getProfileIdentityLabel(profile).replace(/^Particulier(?: · )?/, '') || 'Paramètres';
  const cover = profile.cover_url && profile.cover_url !== failedCover ? profile.cover_url : null;
  const edit = () => router.push('/profile/edit');
  const settings = () => router.push('/settings');
  const canSuggest = showPosterSuggestDrawer && !isProfessionnelAccount;

  return (
    <View style={styles.container}>
      <IdentityAppBackground />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Mon profil" onBack={handleBack} right={
          <TouchableOpacity style={styles.settings} accessibilityRole="button"
            accessibilityLabel="Paramètres" onPress={settings}>
            <SettingsIcon size={21} color={colors.brand.ink} />
          </TouchableOpacity>
        } />
        <View style={styles.panel}>
          <Image
            source={cover ? { uri: cover } : require('../../assets/images/home/territory-gauge-landscape-v2.png')}
            onError={() => { if (cover) setFailedCover(cover); }}
            style={[styles.cover, { height: Math.min(154, Math.round((width - 32) / 2.85)) }]}
            resizeMode="cover"
            accessible={false}
          />
          <View style={styles.identity}>
            <View style={styles.social}>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Modifier mon profil"
                onPress={edit} style={styles.avatar}>
                <UserAvatar uri={profile.avatar_url} name={profile.display_name} size={86} />
              </TouchableOpacity>
              {features.socialPeers && (
                <View style={styles.stats}>
                  {(['followers', 'following'] as const).map((tab) => {
                    const label = tab === 'followers' ? 'Abonnés' : 'Suivis';
                    const count = followCounts[tab];
                    return (
                      <TouchableOpacity key={tab} style={styles.stat} accessibilityRole="button"
                        accessibilityLabel={`${label} : ${count}`}
                        onPress={() => router.push(`/community/follows?userId=${profile.id}&tab=${tab}` as any)}>
                        <Text style={styles.count} numberOfLines={1} adjustsFontSizeToFit>
                          {count.toLocaleString('fr-FR')}
                        </Text>
                        <Text style={styles.label}>{label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
            <Text style={styles.name} accessibilityRole="header">{profile.display_name}</Text>
            {profile.city && (
              <View style={styles.city}>
                <LocationIcon size={15} color={colors.brand.textSecondary} />
                <Text style={styles.cityText}>{profile.city}</Text>
              </View>
            )}
            {profile.bio?.trim() ? <Text style={styles.bio}>{profile.bio}</Text> : null}
            {showModeSwitch && (
              <ModeSwitch mode={activeMode} loading={savingMode} onChange={(mode) => void setActiveMode(mode)} />
            )}
            <View style={styles.actions}>
              <TouchableOpacity accessibilityRole="button" style={styles.action} onPress={edit}>
                <Pencil size={16} color={colors.brand.ink} />
                <Text style={styles.actionText}>Modifier le profil</Text>
              </TouchableOpacity>
              {features.socialPeers && (
                <TouchableOpacity accessibilityRole="button" style={[styles.action, styles.invite]}
                  onPress={() => router.push('/profile/invite')}>
                  <UserPlus size={17} color={colors.brand.onAccent} />
                  <Text style={styles.actionText}>Inviter des amis</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>

        {(!isProfessionnelAccount || showMySuggestions || showMyEvents) && (
          <>
            <Text style={styles.heading} accessibilityRole="header">Mes moments</Text>
            <View style={styles.panel}>
              {!isProfessionnelAccount && (
                <ProfileLink icon={AgendaIcon} title="Mon agenda" hint="Retrouve les sorties que tu aimes"
                  onPress={() => router.push('/(tabs)/favorites')} />
              )}
              {showMySuggestions && (
                <ProfileLink icon={Lightbulb} title="Mes suggestions" hint="Suis la publication de tes idées"
                  onPress={handleViewMySuggestions} />
              )}
              {showMyEvents && (
                <ProfileLink icon={DateIcon} title="Mes événements" onPress={handleViewMyEvents} />
              )}
              {canSuggest && (
                <ProfileLink icon={Sparkles} title="Proposer depuis une affiche"
                  onPress={() => router.push(`${routes.posterSuggest}?source=community_suggest` as any)} />
              )}
            </View>
          </>
        )}

        <Text style={styles.heading} accessibilityRole="header">Mon compte</Text>
        <View style={styles.panel}>
          <ProfileLink icon={SettingsIcon} title={accountLabel} hint={profile.email}
            onPress={settings} />
          <ProfileLink icon={LogOut} title="Se déconnecter" onPress={handleSignOut} />
        </View>
        <TouchableOpacity accessibilityRole="button" style={styles.forget} onPress={handleForgetDevice}>
          <Text style={styles.hint}>Oublier cet appareil</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

function ProfileLink({ icon: Icon, title, hint, onPress }: {
  icon: LucideIcon;
  title: string;
  hint?: string | null;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.link} onPress={onPress} accessibilityRole="button">
      <View style={styles.icon}><Icon size={20} color={colors.brand.ink} /></View>
      <View style={styles.linkBody}>
        <Text style={styles.linkTitle}>{title}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <ChevronRight size={18} color={colors.brand.textSecondary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.brand.page },
  content: { paddingBottom: 52 },
  settings: {
    width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
    borderRadius: 22, backgroundColor: colors.brand.surface,
  },
  panel: {
    ...shadows.sm, marginHorizontal: 16, borderRadius: 24, backgroundColor: colors.brand.surface,
  },
  cover: {
    width: '100%', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    backgroundColor: colors.brand.surfaceMuted,
  },
  identity: { paddingHorizontal: 16, paddingBottom: 16 },
  social: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 2 },
  avatar: { marginTop: -46, padding: 4, backgroundColor: colors.brand.surface, borderRadius: 48 },
  stats: { flex: 1, flexDirection: 'row', paddingTop: 3 },
  stat: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  count: { ...typography.h4, color: colors.brand.ink },
  label: { ...typography.caption, color: colors.brand.textSecondary, textAlign: 'center' },
  name: { ...typography.h2, color: colors.brand.ink, fontSize: 24, lineHeight: 32 },
  city: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  cityText: { ...typography.bodySmall, color: colors.brand.textSecondary, flexShrink: 1 },
  bio: { ...typography.bodySmall, lineHeight: 21, color: colors.brand.ink, marginTop: 10 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 16 },
  action: {
    flex: 1, flexDirection: 'row', backgroundColor: colors.brand.surfaceMuted,
    alignItems: 'center', justifyContent: 'center', minHeight: 46, padding: 8, borderRadius: 15, gap: 6,
  },
  invite: { backgroundColor: colors.brand.secondary },
  actionText: { ...typography.h6, fontSize: 13, lineHeight: 18, color: colors.brand.ink, flexShrink: 1, textAlign: 'center' },
  heading: { ...typography.h4, color: colors.brand.ink, marginHorizontal: 22, marginTop: 24, marginBottom: 10 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brand.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  linkBody: { flex: 1, gap: 2 },
  linkTitle: { ...typography.h6, color: colors.brand.ink },
  hint: { ...typography.caption, color: colors.brand.textSecondary },
  forget: { alignItems: 'center', justifyContent: 'center', minHeight: 54 },
  fallback: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  loadingText: { ...typography.body, color: colors.brand.textSecondary, marginTop: spacing.md },
});
