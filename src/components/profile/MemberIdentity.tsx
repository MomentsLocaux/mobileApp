import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';
import { UserAvatar } from '@/components/ui/UserAvatar';

export function MemberIdentity({ avatarUrl, name, city, children }: React.PropsWithChildren<{
  avatarUrl?: string | null;
  name?: string | null;
  city?: string | null;
}>) {
  return (
    <View style={styles.headerOverlay}>
      <UserAvatar
        uri={avatarUrl}
        name={name}
        size={100}
        style={styles.avatar}
      />
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.meta}>{city || 'Membre de la communauté'}</Text>
      {children}
    </View>
  );
}

export const memberStyles = StyleSheet.create({
  header: {
    backgroundColor: 'transparent',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  backText: {
    ...typography.bodySmall,
    color: colors.brand.text,
    fontWeight: '600',
  },
  coverFallback: {
    width: '100%',
    height: 120,
    backgroundColor: colors.brand.surfaceMuted,
  },
  headerOverlay: {
    alignItems: 'center',
    marginTop: -60,
    paddingBottom: spacing.md,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: borderRadius.full,
    borderWidth: 3,
    borderColor: colors.brand.surface,
    marginBottom: spacing.sm,
  },
  name: {
    ...typography.h3,
    color: colors.brand.text,
  },
  meta: {
    ...typography.bodySmall,
    color: colors.brand.textSecondary,
    marginBottom: spacing.xs,
  },
  profileActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.brand.secondary,
  },
  followButtonActive: {
    backgroundColor: colors.brand.surface,
    borderWidth: 1,
    borderColor: colors.neutral[200],
  },
  followText: {
    ...typography.body,
    color: colors.brand.onAccent,
    fontWeight: '700',
  },
  followTextActive: {
    color: colors.brand.textSecondary,
  },
  messageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.brand.surface,
    borderWidth: 1,
    borderColor: colors.neutral[200],
  },
  messageButtonDisabled: {
    opacity: 0.7,
  },
  messageText: {
    ...typography.bodySmall,
    color: colors.brand.text,
    fontWeight: '700',
  },
  reportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.brand.surfaceMuted,
  },
  reportText: {
    ...typography.bodySmall,
    color: colors.brand.text,
    fontWeight: '600',
  },
});
const styles = memberStyles;
