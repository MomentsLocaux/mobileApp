import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Users } from 'lucide-react-native';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { colors, typography } from '@/constants/theme';
import type { FriendHint } from '@/utils/home-friends';

export function FriendFaces({ hint, size = 22 }: { hint: FriendHint; size?: number }) {
  return <View style={styles.faces} accessible={false}>
    {hint.people.length ? hint.people.map((person, i) => (
      <View key={i} style={i ? { marginLeft: -size / 3 } : undefined}>
        <UserAvatar uri={person.avatar} name={person.name} size={size} />
      </View>
    )) : <Users size={size} color={colors.primary[800]} />}
  </View>;
}

export function FriendHintLine({ hint, dark }: { hint?: FriendHint; dark?: boolean }) {
  if (!hint) return null;
  return <View style={styles.line}>
    {(!dark || hint.people.length > 0) && <FriendFaces hint={hint} />}
    <Text numberOfLines={2} style={[styles.text, dark && styles.light]}>{hint.label}</Text>
  </View>;
}
const styles = StyleSheet.create({
  faces: { flexDirection: 'row', alignItems: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 6 },
  text: { ...typography.label, flexShrink: 1, color: colors.primary[800] },
  light: { color: colors.brand.surface },
});
