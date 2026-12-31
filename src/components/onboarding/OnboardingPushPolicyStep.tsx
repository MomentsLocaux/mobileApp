import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CalendarHeart, MapPin } from 'lucide-react-native';
import { colors, spacing, typography } from '@/constants/theme';
import { PUSH_POLICY_OPTIONS, type PushPolicy } from '@/utils/push-personalization';
import { OnboardingChoice } from './OnboardingPanels';

type Props = {
  policy: PushPolicy | null;
  onChangePolicy: (policy: PushPolicy) => void;
};

export function OnboardingPushPolicyStep({ policy, onChangePolicy }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title} accessibilityRole="header">
        Quelles alertes veux-tu ?
      </Text>
      <Text style={styles.subtitle}>
        Choisis tes alertes. Tu pourras régler leur fréquence juste après.
      </Text>

      <View accessibilityRole="radiogroup" style={styles.group}>
        {PUSH_POLICY_OPTIONS.map((option) => {
          const selected = policy === option.id;
          return (
            <OnboardingChoice
              key={option.id}
              icon={option.id === 'local' ? MapPin : CalendarHeart}
              title={option.title}
              detail={option.detail}
              selected={selected}
              onSelect={() => onChangePolicy(option.id)}
            />
          );
        })}
      </View>

      <Text style={styles.note}>Ces choix restent modifiables dans Paramètres.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.md,
  },
  title: {
    ...typography.h2,
    letterSpacing: -1.1,
    color: colors.brand.text,
  },
  subtitle: {
    ...typography.bodySmall,
    color: colors.brand.textSecondary,
    lineHeight: 22,
  },
  group: {
    gap: 12,
  },
  note: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    lineHeight: 18,
  },
});
