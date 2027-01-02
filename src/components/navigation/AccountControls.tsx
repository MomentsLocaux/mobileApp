import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PremiumAvatarFrame } from '@/components/premium/PremiumAvatarFrame';
import { BrandIcon, type BrandIconName } from '@/components/ui/BrandIcon';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { colors } from '@/constants/theme';

export function ProfileTabIcon({ avatarUrl, name, size, focused = false, isGuest = false, unreadNotifications }: {
  avatarUrl?: string | null;
  name?: string | null;
  size: number;
  focused?: boolean;
  isGuest?: boolean;
  unreadNotifications: number;
}) {
  return (
    <View style={styles.profileTabIconWrap}>
      {avatarUrl ? (
        <PremiumAvatarFrame isPremium={false} size={26} showBadge={false}>
          <UserAvatar
            uri={avatarUrl}
            name={name}
            size={26}
            style={focused ? styles.tabAvatarActive : undefined}
          />
        </PremiumAvatarFrame>
      ) : (
        <BrandIcon
          name="user"
          size={size}
          active={focused && !isGuest}
          color={isGuest ? colors.brand.textSecondary : colors.brand.ink}
        />
      )}
      {unreadNotifications > 0 ? (
        <View style={styles.profileTabBadge}>
          <Text style={styles.profileTabBadgeText}>
            {unreadNotifications > 99 ? '99+' : unreadNotifications}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export function AccountLinks({ unreadNotifications, onSettings, onNotifications }: {
  unreadNotifications: number;
  onSettings: () => void;
  onNotifications: () => void;
}) {
  return (
    <View style={styles.drawerSection}>
      <Text style={styles.sectionTitle}>COMPTE</Text>
      <DrawerLink
        icon="settings"
        label="Paramètres"
        onPress={onSettings}
      />
      <DrawerLink
        icon="bell"
        label="Notifications"
        badgeCount={unreadNotifications}
        onPress={onNotifications}
      />
    </View>
  );
}

export const DrawerLink = ({
  icon,
  label,
  onPress,
  active,
  badgeCount,
  iconColor,
  premium,
}: {
  icon: BrandIconName;
  label: string;
  onPress: () => void;
  active?: boolean;
  badgeCount?: number;
  iconColor?: string;
  premium?: boolean;
}) => (
  <TouchableOpacity
    style={[
      styles.linkRow,
      active && styles.linkRowActive,
      premium && styles.linkRowPremium,
    ]}
    onPress={onPress}
    activeOpacity={0.7}
    accessibilityRole="button"
    accessibilityLabel={
      typeof badgeCount === 'number' && badgeCount > 0
        ? `${label}, ${badgeCount} notification${badgeCount > 1 ? 's' : ''}`
        : label
    }
    accessibilityState={{ selected: !!active }}
  >
    <BrandIcon
      name={icon}
      size={22}
      active={Boolean(active)}
      color={iconColor || (active ? colors.brand.ink : colors.brand.textSecondary)}
    />
    <View style={styles.linkLabelWrapper}>
      <Text style={[styles.linkLabel, active && styles.linkLabelActive, premium && styles.linkLabelPremium]}>
        {label}
      </Text>
    </View>
    {typeof badgeCount === 'number' && badgeCount > 0 ? (
      <View style={styles.linkBadge}>
        <Text style={styles.linkBadgeText}>{badgeCount > 99 ? '99+' : badgeCount}</Text>
      </View>
    ) : null}
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  tabAvatarActive: {
    borderWidth: 2,
    borderColor: colors.brand.secondary,
  },
  profileTabIconWrap: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileTabBadge: {
    position: 'absolute',
    top: -5,
    right: -9,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.error,
    borderWidth: 2,
    borderColor: colors.brand.primary,
  },
  profileTabBadgeText: {
    fontSize: 9,
    color: '#fff',
    fontWeight: '700',
    lineHeight: 10,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 2,
    marginHorizontal: 16,
  },
  linkLabelWrapper: {
    flex: 1,
    marginLeft: 14,
  },
  linkLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.brand.textSecondary,
  },
  linkBadge: {
    backgroundColor: colors.brand.secondary,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkBadgeText: {
    color: colors.brand.onAccent,
    fontSize: 11,
    fontWeight: 'bold',
  },
  linkRowPremium: {
    borderWidth: 1,
    borderColor: colors.brand.premiumBorder,
    backgroundColor: colors.brand.premiumMuted,
    borderRadius: 12,
  },
  linkLabelPremium: {
    color: colors.brand.premiumLight,
    fontWeight: '700',
  },
  drawerSection: {
    gap: 4,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.brand.textSecondary,
    marginBottom: 8,
    marginLeft: 24,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  linkRowActive: {
    backgroundColor: 'rgba(124, 181, 24, 0.15)',
    borderRadius: 12,
  },
  linkLabelActive: {
    color: colors.brand.secondary,
    fontWeight: '700',
  },
});
