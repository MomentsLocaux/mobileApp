import type { Mention } from '@/utils/comment-mentions';
import { MentionInput } from '@/components/events/CommentMentions';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Star } from 'lucide-react-native';
import { Button } from '@/components/ui/Button';
import { borderRadius, colors, spacing, typography } from '@/constants/theme';

type Props = {
  memory: boolean;
  onMemoryChange?: (active: boolean) => void;
  mentions: Mention[];
  onMentionsChange: (mentions: Mention[]) => void;
  value: string;
  onChangeText: (value: string) => void;
  onSubmit: () => void;
  submitting?: boolean;
  ratingsEnabled?: boolean;
  ratingHint?: string | null;
  rating: number | null;
  onChangeRating: (rating: number | null) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onLayout?: () => void;
};

export function AlbumDiscussionComposer({
  value, mentions, onMentionsChange, memory, onMemoryChange,
  onChangeText,
  onSubmit,
  submitting = false,
  ratingsEnabled = false,
  ratingHint = null,
  rating,
  onChangeRating,
  onFocus,
  onBlur,
  onLayout,
}: Props) {
  return (
    <View style={styles.card} onLayout={onLayout}>
      <Text style={styles.title}>Écrire un commentaire</Text>
      {onMemoryChange && !rating && (
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: memory }}
          onPress={() => onMemoryChange(!memory)} style={[styles.memory, memory && styles.selected]}>
          <Text style={styles.memoryLabel}>{memory ? '✓ ' : ''}Partager mon expérience</Text>
          <Text style={styles.hint}>Ton témoignage pourra apparaître dans les moments vécus près de chez toi.</Text>
        </Pressable>
      )}
      {memory ? null : ratingsEnabled ? (
        <View style={styles.stars}>
          {[1, 2, 3, 4, 5].map((value) => {
            const active = (rating ?? 0) >= value;
            return (
              <Pressable
                key={value}
                style={styles.star}
                onPress={() => onChangeRating(rating === value ? null : value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Noter ${value} sur 5`}
              >
                <Star
                  size={22}
                  color={colors.brand.warning}
                  fill={active ? colors.brand.warning : 'transparent'}
                />
              </Pressable>
            );
          })}
        </View>
      ) : ratingHint ? (
        <Text style={styles.hint}>{ratingHint}</Text>
      ) : null}
      {!!rating && <Text style={styles.hint}>Ton avis pourra apparaître dans les moments vécus près de chez toi.</Text>}
      <MentionInput mentions={mentions} onMentionsChange={onMentionsChange} editable={!submitting}
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={memory ? 'Raconte ton moment…' : ratingsEnabled ? 'Partage une discussion ou un avis' : 'Partage une discussion'}
        placeholderTextColor={colors.brand.textSecondary}
        multiline
        scrollEnabled
        maxLength={1000}
        textAlignVertical="top"
        onFocus={onFocus}
        onBlur={onBlur}
        accessibilityLabel="Commentaire"
      />
      <Button
        title={memory ? 'Publier mon témoignage' : 'Publier'}
        onPress={onSubmit}
        loading={submitting}
        disabled={!value.trim() || submitting}
        fullWidth
      />
    </View>
  );
}

const styles = StyleSheet.create({
  memory: { borderWidth: 1, borderColor: colors.brand.line, padding: 12, borderRadius: 16, gap: 4 },
  selected: { backgroundColor: colors.brand.surfaceMuted, borderColor: colors.brand.secondary },
  memoryLabel: { ...typography.h6, color: colors.brand.ink },
  card: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.brand.surface,
  },
  title: {
    ...typography.h6,
    color: colors.brand.text,
    fontWeight: '800',
  },
  hint: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  stars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  star: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    height: 88,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.brand.page,
    ...typography.body,
    color: colors.brand.text,
  },
});
