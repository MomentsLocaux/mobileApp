import { WidgetArt } from './WidgetArt';
import { homeAction } from './home-action-styles';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LUMIA_AVATAR_LOCAL, LUMIA_NAME } from '@/constants/lumia';
import { colors, spacing, typography } from '@/constants/theme';

type Props = {
  compact?: boolean;
  onPress: () => void;
};

export function HomeLumiaProposals({ compact = false, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${LUMIA_NAME} te propose des idées à explorer`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, compact && styles.compact, pressed && homeAction.pressed]}
    >
      {compact && <WidgetArt id="lumia" mode="header" />}
      <Image source={LUMIA_AVATAR_LOCAL} style={styles.avatar} accessibilityIgnoresInvertColors />
      {compact ? (
        <Text style={[styles.copy, styles.title, styles.link]}>Les idées de {LUMIA_NAME}</Text>
      ) : (
        <View style={styles.copy}>
          <Text style={styles.kicker}>{LUMIA_NAME.toUpperCase()}</Text>
          <Text style={styles.title}>Je te glisse des idées à explorer</Text>
          <Text style={styles.detail}>Swipe, garde, ou passe — à ton rythme.</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.brand.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  compact: { paddingVertical: spacing.sm },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  kicker: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  link: { textDecorationLine: 'underline' },
  title: {
    ...typography.body,
    color: colors.brand.text,
    fontWeight: '700',
  },
  detail: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
});
