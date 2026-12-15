import React, { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { borderRadius, colors, spacing, typography } from '@/constants/theme';
import { haptics } from '@/utils/haptics';
import type { AlbumReactionCounts, AlbumReactionType } from '@/utils/album-post-reactions';

export type { AlbumReactionCounts, AlbumReactionType } from '@/utils/album-post-reactions';
export { emptyAlbumReactionCounts } from '@/utils/album-post-reactions';

const REACTIONS: { type: AlbumReactionType; emoji: string; label: string }[] = [
  { type: 'love', emoji: '❤️', label: 'J’aime' },
  { type: 'applause', emoji: '👏', label: 'Bravo' },
  { type: 'fire', emoji: '🔥', label: 'Au top' },
];

type Props = {
  counts: AlbumReactionCounts;
  selected: AlbumReactionType | null;
  onSelect: (type: AlbumReactionType) => void;
  disabled?: boolean;
};

export function AlbumReactionChips({ counts, selected, onSelect, disabled }: Props) {
  const pendingRef = useRef(false);

  return (
    <View style={styles.row} accessibilityRole="summary">
      {REACTIONS.map(({ type, emoji, label }) => {
        const active = selected === type;
        const count = counts[type] || 0;
        return (
          <Pressable
            key={type}
            style={[
              styles.chip,
              active && (type === 'love' ? styles.chipLoveActive : styles.chipActive),
              disabled && styles.chipDisabled,
            ]}
            disabled={disabled}
            onPress={() => {
              if (pendingRef.current) return;
              pendingRef.current = true;
              haptics.selection();
              onSelect(type);
              requestAnimationFrame(() => {
                pendingRef.current = false;
              });
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: active, disabled: !!disabled }}
            accessibilityLabel={
              count > 0 ? `${label}, ${count}${active ? ', sélectionné' : ''}` : label
            }
          >
            <Text style={styles.emoji}>{emoji}</Text>
            {count > 0 ? (
              <Text style={[styles.count, active && styles.countActive]}>{count}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.sm,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.brand.line,
    backgroundColor: colors.brand.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipActive: {
    borderColor: 'rgba(124, 181, 24, 0.45)',
    backgroundColor: colors.brand.tint,
  },
  chipLoveActive: {
    borderColor: 'rgba(244, 114, 182, 0.45)',
    backgroundColor: 'rgba(252, 231, 243, 0.95)',
  },
  chipDisabled: {
    opacity: 0.55,
  },
  emoji: {
    fontSize: 15,
    lineHeight: 18,
  },
  count: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    fontWeight: '800',
  },
  countActive: {
    color: colors.brand.text,
  },
});
