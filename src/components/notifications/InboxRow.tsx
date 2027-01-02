import React, { useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, spacing, borderRadius, typography } from '@/constants/theme';
import type { AppNotificationType } from '@/services/notifications.service';
import { UserAvatar } from '@/components/ui/UserAvatar';
import {
  Bell,
  CalendarCheck2,
  Image as ImageIcon,
  MessageCircle,
  MessageSquareWarning,
  ShieldAlert,
  Trophy,
  UserPlus,
  type LucideIcon,
} from 'lucide-react-native';
import { HeartIcon, LocationIcon } from '@/components/ui/ActionIcons';
import { hasRenderableAvatar } from '@/constants/avatar-presets';
import { getCategoryColor, getCategoryLucideIcon, getCategoryTextColor } from '@/constants/categories';
import {
  MOMENTS_LOCAUX_ORGANIZER_AVATAR_LOCAL,
  isLegacyPlatformBrandAvatar,
} from '@/constants/branding';

export const INBOX_FILTER_OPTIONS = [
  { value: 'all' as const, label: 'Toutes' },
  { value: 'unread' as const, label: 'Non lues' },
];

export const AVATAR_SIZE = 56;
const BADGE_SIZE = 22;
const UNREAD_FILL = 'rgba(124, 181, 24, 0.16)';

const typeIcon = (type: AppNotificationType): LucideIcon => {
  if (type === 'direct_message' || type === 'social_mention') return MessageCircle;
  if (type === 'social_follow') return UserPlus;
  if (type === 'social_like') return HeartIcon;
  if (type === 'event_published' || type === 'event_refused' || type === 'event_request_changes') {
    return CalendarCheck2;
  }
  if (type === 'event_nearby_new' || type === 'event_nearby_live' || type === 'event_soon') {
    return LocationIcon;
  }
  if (type === 'media_approved' || type === 'media_rejected') {
    return ImageIcon;
  }
  if (type === 'warning_received' || type === 'user_banned') {
    return ShieldAlert;
  }
  if (type === 'contest_entry_refused' || type === 'contest_results') {
    return Trophy;
  }
  if (type === 'moderation_escalation') {
    return MessageSquareWarning;
  }
  return Bell;
};

function NotificationAvatar({
  uri,
  categorySlug,
  type,
}: {
  uri: string | null;
  categorySlug: string | null;
  type: AppNotificationType;
}) {
  const [failed, setFailed] = useState(false);
  const showUserAvatar = hasRenderableAvatar(uri) && !isLegacyPlatformBrandAvatar(uri) && !failed;
  const social = type === 'social_follow' || type === 'social_like';
  const BadgeIcon = categorySlug && !social ? getCategoryLucideIcon(categorySlug) : typeIcon(type);
  const badgeColor = categorySlug ? getCategoryColor(categorySlug) : colors.brand.secondary;
  const badgeIconColor = categorySlug ? getCategoryTextColor(categorySlug) : colors.brand.onAccent;

  return (
    <View style={styles.avatarWrap}>
      {showUserAvatar ? (
        <UserAvatar uri={uri} size={AVATAR_SIZE} fallback="empty" onRemoteError={() => setFailed(true)} />
      ) : (
        <Image
          source={MOMENTS_LOCAUX_ORGANIZER_AVATAR_LOCAL}
          style={styles.avatar}
          accessibilityIgnoresInvertColors
        />
      )}
      <View style={[styles.typeBadge, { backgroundColor: badgeColor }]}>
        <BadgeIcon size={12} color={badgeIconColor} strokeWidth={2.4} />
      </View>
    </View>
  );
}


export function InboxRow({ read, onPress, accessibilityLabel, uri, categorySlug, type, copy, relative }: {
  read: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  uri: string | null;
  categorySlug: string | null;
  type: AppNotificationType;
  copy: { headline: string; supporting?: string | null };
  relative?: string;
}) {
  return (
    <TouchableOpacity
      style={[styles.itemRow, read ? styles.itemRead : styles.itemUnread]}
      onPress={onPress}
      activeOpacity={0.72}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <NotificationAvatar
        uri={uri}
        categorySlug={categorySlug}
        type={type}
      />
      <View style={styles.itemCopy}>
        <Text style={styles.itemText}>
          <Text style={styles.itemHeadline}>{copy.headline}</Text>
          {copy.supporting ? <Text style={styles.itemSupporting}>{` ${copy.supporting}`}</Text> : null}
          {relative ? <Text style={styles.itemDate}>{` · ${relative}`}</Text> : null}
        </Text>
      </View>
      {!read ? <View style={styles.unreadDot} /> : <View style={styles.unreadDotSpacer} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.brand.line,
  },
  itemUnread: {
    backgroundColor: UNREAD_FILL,
  },
  itemRead: {
    backgroundColor: 'transparent',
  },
  avatarWrap: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    backgroundColor: colors.brand.surfaceMuted,
  },
  typeBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: BADGE_SIZE,
    height: BADGE_SIZE,
    borderRadius: BADGE_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.brand.page,
  },
  itemCopy: {
    flex: 1,
    gap: 6,
  },
  itemText: {
    ...typography.bodySmall,
    color: colors.brand.text,
  },
  itemHeadline: {
    ...typography.bodySmall,
    color: colors.brand.text,
    fontWeight: '700',
  },
  itemSupporting: {
    ...typography.bodySmall,
    color: colors.brand.text,
    fontWeight: '400',
  },
  itemDate: {
    ...typography.bodySmall,
    color: colors.brand.textSecondary,
    fontWeight: '400',
  },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: borderRadius.full,
    backgroundColor: colors.brand.secondary,
  },
  unreadDotSpacer: {
    width: 10,
    height: 10,
  },
});

export const inboxRowStyles = styles;
