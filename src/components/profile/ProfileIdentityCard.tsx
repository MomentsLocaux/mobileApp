import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Pencil, UserPlus } from 'lucide-react-native';
import { LocationIcon } from '@/components/ui/ActionIcons';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { features } from '@/config/features';
import { colors, shadows, typography } from '@/constants/theme';

type Props = React.PropsWithChildren<{
  profile: { display_name?: string | null; city?: string | null; bio?: string | null; avatar_url?: string | null };
  width: number;
  cover?: string | null;
  onCoverError: (url: string) => void;
  followCounts: { followers: number; following: number };
  onFollows: (tab: 'followers' | 'following') => void;
  edit: () => void;
  invite: () => void;
}>;

export function ProfileIdentityCard({ profile, width, cover, onCoverError, followCounts, onFollows, edit, invite, children }: Props) {
  return (
    <View style={styles.panel}>
      <Image
        source={cover ? { uri: cover } : require('../../../assets/images/home/territory-gauge-landscape-v2.png')}
        onError={() => { if (cover) onCoverError(cover); }}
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
                    onPress={() => onFollows(tab)}>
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
        {children}
        <View style={styles.actions}>
          <TouchableOpacity accessibilityRole="button" style={styles.action} onPress={edit}>
            <Pencil size={16} color={colors.brand.ink} />
            <Text style={styles.actionText}>Modifier le profil</Text>
          </TouchableOpacity>
          {features.socialPeers && (
            <TouchableOpacity accessibilityRole="button" style={[styles.action, styles.invite]}
              onPress={invite}>
              <UserPlus size={17} color={colors.brand.onAccent} />
              <Text style={styles.actionText}>Inviter des amis</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
});
