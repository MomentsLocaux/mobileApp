import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { UsersRound, Globe2 } from 'lucide-react-native';
import { colors, spacing, typography } from '@/constants/theme';
import type { ProfileMessagingVisibility } from '@/utils/messaging-access';
import { OnboardingChoice } from './OnboardingPanels';

const OPTIONS: { value: ProfileMessagingVisibility; title: string; detail: string }[] = [
  {
    value: 'private',
    title: 'Mes contacts mutuels',
    detail: 'Seules les personnes que tu suis et qui te suivent peuvent t’écrire.',
  },
  {
    value: 'public',
    title: 'Tous les membres',
    detail: 'N’importe quel membre connecté peut t’écrire, même sans te suivre.',
  },
];

type Props = {
  visibility: ProfileMessagingVisibility;
  onChange: (visibility: ProfileMessagingVisibility) => void;
};

export function OnboardingMessagingStep({ visibility, onChange }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title} accessibilityRole="header">
        Qui peut t’écrire ?
      </Text>
      <Text style={styles.subtitle}>
        Ton profil reste visible. Les membres peuvent voir ton nom, ta ville et te suivre dans les deux cas.
      </Text>

      <View accessibilityRole="radiogroup" style={styles.group}>
        {OPTIONS.map((option) => {
          const selected = visibility === option.value;
          return (
            <OnboardingChoice
              key={option.value}
              icon={option.value === 'private' ? UsersRound : Globe2}
              title={option.title}
              detail={option.detail}
              selected={selected}
              onSelect={() => onChange(option.value)}
            />
          );
        })}
      </View>

      <Text style={styles.note}>
        Tu pourras changer ça dans Paramètres, Visibilité du profil.
      </Text>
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
