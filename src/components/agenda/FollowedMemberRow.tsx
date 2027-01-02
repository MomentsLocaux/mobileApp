import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BrandIcon } from '@/components/ui/BrandIcon';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { colors, spacing, typography } from '@/constants/theme';

export function FollowedMemberRow({ member, onPress }: {
  member: { display_name: string; avatar_url?: string | null; city?: string | null };
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={styles.memberCard}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={member.display_name}
    >
      <UserAvatar uri={member.avatar_url} name={member.display_name} size={52} />
      <View style={styles.memberBody}>
        <Text style={styles.memberName}>{member.display_name}</Text>
        <Text style={styles.memberMeta}>{member.city || 'Membre'}</Text>
      </View>
      <BrandIcon name="users" size={18} color={colors.brand.textSecondary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.brand.line,
  },
  memberBody: {
    flex: 1,
    gap: 2,
  },
  memberName: {
    ...typography.body,
    color: colors.brand.text,
    fontWeight: '700',
  },
  memberMeta: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
});
