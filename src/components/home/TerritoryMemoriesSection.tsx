// Conservé pour référence. Le fil « La vie d'ici » compose ces souvenirs dans TerritoryLifeSection.
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Images } from 'lucide-react-native';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { colors, shadows, spacing, typography } from '@/constants/theme';
import type { TerritoryMemory } from '@/services/territory-signals.service';
import { TerritorySectionHeader } from './TerritorySectionHeader';

type Props = {
  memories: TerritoryMemory[];
  onOpen: (memory: TerritoryMemory) => void;
  onSeeMore: () => void;
};

const badges = [
  ['loveCount', '❤️', 'j’aime'],
  ['applauseCount', '👏', 'bravo'],
  ['fireCount', '🔥', 'au top'],
  ['commentCount', '💬', 'commentaires'],
] as const;

function MemoryCard({ memory, width, onOpen }: Pick<Props, 'onOpen'> & { memory: TerritoryMemory; width: number }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const counts = badges.filter(([key]) => memory[key] > 0);
  const summary = counts.map(([key, , label]) => `${memory[key]} ${label}`).join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[`Ouvrir le souvenir. ${memory.title}`, summary].filter(Boolean).join('. ')}
      onPress={() => onOpen(memory)}
      style={({ pressed }) => [styles.card, { width }, pressed && styles.pressed]}
    >
      {failedUrl === memory.imageUrl ? (
        <View style={[styles.image, styles.fallback]}><Images size={30} color={colors.brand.textSecondary} /></View>
      ) : (
        <EventCoverImage uri={memory.imageUrl} style={styles.image} recyclingKey={memory.postId}
          variant="list" onError={() => setFailedUrl(memory.imageUrl)} />
      )}
      <Text style={styles.cardTitle} numberOfLines={2}>{memory.title}</Text>
      {counts.length > 0 ? (
        <View style={styles.counts}>
          {counts.map(([key, emoji]) => (
            <Text key={key} style={styles.count}>{emoji} {memory[key]}</Text>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

export function TerritoryMemoriesSection({ memories, onOpen, onSeeMore }: Props) {
  const { width } = useWindowDimensions();
  if (!memories.length) return null;
  const available = width - 2 * (spacing.sm + spacing.md);
  const cardWidth = memories.length === 1 ? Math.min(available, 420) : Math.min(240, (available - 10) / 2);
  return (
    <View style={styles.section}>
      <TerritorySectionHeader
        icon={Images}
        title="Les moments vécus près de chez toi"
        subtitle="Les derniers souvenirs partagés par la communauté."
        action="Voir plus"
        onSeeMore={onSeeMore}
      />
      <ScrollView
        horizontal
        style={styles.viewport}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.carousel}
        snapToInterval={cardWidth + 10}
        decelerationRate="fast"
      >
        {memories.map(memory => (
          <MemoryCard key={memory.postId} memory={memory} width={cardWidth} onOpen={onOpen} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingTop: spacing.md, marginHorizontal: spacing.sm, borderRadius: 26,
    backgroundColor: colors.brand.surface, ...shadows.sm,
  },
  viewport: { marginHorizontal: spacing.sm },
  carousel: { gap: 10, paddingHorizontal: spacing.sm, paddingTop: 12, paddingBottom: spacing.md },
  card: { backgroundColor: colors.brand.surface, borderRadius: 17, paddingBottom: 10, ...shadows.md },
  pressed: { opacity: 0.75 },
  image: { width: '100%', aspectRatio: 1.4, maxHeight: 190, borderRadius: 15, backgroundColor: colors.brand.surfaceMuted },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  cardTitle: { ...typography.label, color: colors.brand.text, marginHorizontal: 10, marginTop: 8, marginBottom: 4 },
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, paddingHorizontal: 8, marginTop: 'auto' },
  count: { ...typography.caption, color: colors.brand.text, backgroundColor: '#F3F6F4', borderRadius: 14, paddingHorizontal: 6, paddingVertical: 4 },
});
