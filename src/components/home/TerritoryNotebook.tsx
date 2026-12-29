import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Pencil } from 'lucide-react-native';
import { colors, spacing, typography } from '@/constants/theme';
import type { Notebook } from '@/utils/territory-activity';

type Props = {
  book: Notebook;
  onEdit: () => void;
  onClose: () => void;
};

export function TerritoryNotebook({ book, onEdit, onClose }: Props) {
  const date = new Date(book.day + 'T12:00:00').toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return (
    <View style={styles.banner}>
      <Pressable
        style={styles.place}
        accessibilityRole="button"
        accessibilityLabel={`Modifier l’exploration de ${book.label}, ${book.radiusKm} km, ${date}`}
        onPress={onEdit}
      >
        <View style={styles.copy}>
          <Text style={styles.title} numberOfLines={2}>
            Tu explores {book.label}
          </Text>
          <Text style={styles.detail}>
            {date} · {book.radiusKm} km
          </Text>
        </View>
        <Pencil size={16} color={colors.brand.text} />
      </Pressable>
      <Pressable style={styles.back} accessibilityRole="button" onPress={onClose}>
        <Text style={styles.link}>Revenir à mon territoire</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    backgroundColor: colors.brand.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    columnGap: spacing.md,
  },
  place: {
    flexDirection: 'row',
    flexGrow: 1,
    flexBasis: 168,
    minHeight: 44,
    gap: spacing.sm,
    alignItems: 'center',
  },
  copy: { flex: 1 },
  title: { ...typography.label, color: colors.brand.text },
  detail: { ...typography.caption, color: colors.brand.textSecondary },
  back: { minHeight: 44, justifyContent: 'center', maxWidth: '100%' },
  link: { ...typography.label, color: colors.brand.text, textDecorationLine: 'underline' },
});
