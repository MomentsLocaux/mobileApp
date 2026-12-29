import { WidgetArt } from './WidgetArt';
import { homeAction } from './home-action-styles';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Images, RefreshCw, Users } from 'lucide-react-native';
import { MemoryFeed } from './MemoryFeed';
import { HomeMapAction } from './HomeMapAction';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { colors, spacing, typography } from '@/constants/theme';
import type { TerritoryMemory } from '@/services/territory-signals.service';
import type { FriendRow } from '@/utils/home-friends';
import { FriendFaces } from './FriendHintLine';

type Props = {
  memories: TerritoryMemory[];
  memoryError: boolean;
  onRetry: () => Promise<void>;
  userId?: string;
  loadMore: (cursor: TerritoryMemory) => Promise<TerritoryMemory[]>;
  onChanged: () => void;
  rows: FriendRow[];
  preview: TerritoryMemory[];
  friendIds: Set<string>;
  onOpenMemory: (memory: TerritoryMemory) => void;
  onOpenSocial: (eventId: string) => void;
};

const reactionBadges = [
  ['loveCount', '❤️', 'j’aime'],
  ['applauseCount', '👏', 'bravo'],
  ['fireCount', '🔥', 'au top'],
  ['commentCount', '💬', 'commentaires'],
] as const;

function MemoryPhoto({ memory, width, onOpen, friend }: { friend: boolean; memory: TerritoryMemory; width: number; onOpen: (memory: TerritoryMemory) => void }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const counts = reactionBadges.filter(([key]) => memory[key] > 0);
  const summary = counts.map(([key, , label]) => `${memory[key]} ${label}`).join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[`Ouvrir le souvenir. ${memory.title}`, summary].filter(Boolean).join('. ')}
      onPress={() => onOpen(memory)}
      style={({ pressed }) => [{ width }, pressed && styles.pressed]}
    >
      {memory.kind === 'review' || memory.kind === 'story' ? (
        <View style={[styles.image, styles.quote]}>
          <Text style={styles.quoteMark}>{memory.rating ? '★'.repeat(memory.rating) : '« Témoignage »'}</Text>
          <Text numberOfLines={2} style={styles.excerpt}>{memory.body}</Text>
        </View>
      ) : failedUrl === memory.imageUrl ? (
        <View style={[styles.image, styles.fallback]}><Images size={28} color={colors.brand.textSecondary} /></View>
      ) : (
        <EventCoverImage uri={memory.imageUrl} style={styles.image} recyclingKey={memory.postId}
          variant="list" onError={() => setFailedUrl(memory.imageUrl)} />
      )}
      {friend && <Text style={styles.byline} numberOfLines={1}>{memory.authorName}</Text>}
      <Text style={styles.photoTitle} numberOfLines={2}>{memory.kind === 'photo' ? memory.title : memory.eventTitle}</Text>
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

export function TerritoryLifeSection({
  memories, memoryError, onRetry, userId, loadMore, onChanged, rows, preview, friendIds, onOpenMemory, onOpenSocial,
}: Props) {
  const [retrying, setRetrying] = useState(false);
  const { width } = useWindowDimensions();
  const [viewing, setViewing] = useState<{ items: TerritoryMemory[]; index: number } | null>(null);
  if (!memories.length && !memoryError && !rows.length && !viewing) return null;

  const available = width - spacing.l * 2;
  const cardWidth = Math.min(148, Math.round(available * 0.41));

  return (
    <View style={styles.section}>
      {viewing && <MemoryFeed memories={viewing.items} initialIndex={viewing.index} userId={userId}
        loadMore={loadMore} onChanged={onChanged} onClose={() => setViewing(null)}
        onOpen={memory => { setViewing(null); onOpenMemory(memory); }} />}
      {preview.length > 0 ? (
        <View style={styles.block}>
          <View style={styles.header}>
          <WidgetArt id="memories" mode="header" />
            <Images size={25} color={colors.primary[800]} />
            <Text style={styles.title} accessibilityRole="header">Derniers moments vécus</Text>
            <HomeMapAction icon={Images} accessibilityLabel="Voir tous les moments vécus" onPress={() => setViewing({ items: memories, index: 0 })} />
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carousel}
            snapToInterval={cardWidth + spacing.sm}
            decelerationRate="fast"
          >
            {preview.map(memory => (
              <MemoryPhoto friend={friendIds.has(memory.authorId)} key={memory.postId} memory={memory} width={cardWidth} onOpen={() => setViewing({ items: memories, index: memories.indexOf(memory) })} />
            ))}
          </ScrollView>
        </View>
      ) : null}
      {memoryError && (
        <View style={styles.header}>
          <WidgetArt id="memories" mode="header" />
          <Text style={[styles.detail, styles.copy]} accessibilityLiveRegion="polite">
            {memories.length ? 'Actualisation des moments vécus impossible.' : 'Impossible de charger les moments vécus.'}
          </Text>
          <HomeMapAction icon={RefreshCw} accessibilityLabel="Réessayer de charger les moments vécus"
            label={retrying ? 'Chargement…' : 'Réessayer'} disabled={retrying}
            onPress={() => {
              setRetrying(true);
              void onRetry().finally(() => setRetrying(false));
            }} />
        </View>
      )}
      {rows.length > 0 && (
        <View style={styles.header}>
          <WidgetArt id="friends" mode="header" />
          <Users size={25} color={colors.primary[800]} />
          <Text style={styles.title} accessibilityRole="header">Du côté de tes amis</Text>
        </View>
      )}
      {rows.map(row => (
        <Pressable key={row.eventId} accessibilityRole="button"
          accessibilityLabel={[row.label, row.title].join('. ')}
          onPress={() => {
            if (row.memory) setViewing({ items: memories, index: memories.indexOf(row.memory) });
            else onOpenSocial(row.eventId);
          }}
          style={({ pressed }) => [styles.row, homeAction.raised, pressed && homeAction.pressed]}>
          <FriendFaces hint={row} size={36} />
          <View style={styles.copy}>
            <Text style={styles.headline} numberOfLines={2}>{row.label}</Text>
            <Text style={styles.detail} numberOfLines={2}>{row.title}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: spacing.l, gap: spacing.xs },
  header: { paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, gap: spacing.sm, flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  title: { ...typography.h4, fontFamily: typography.h2.fontFamily, fontWeight: '700', letterSpacing: -0.5, color: colors.brand.text, flex: 1 },
  block: { gap: spacing.sm, paddingBottom: spacing.md },
  carousel: { gap: spacing.sm, paddingRight: spacing.sm },
  image: { width: '100%', aspectRatio: 1.5, borderRadius: 14, backgroundColor: colors.brand.surfaceMuted },
  quote: { paddingHorizontal: 10, justifyContent: 'center', gap: 4 },
  quoteMark: { ...typography.caption, color: colors.brand.textSecondary },
  excerpt: { ...typography.label, color: colors.brand.ink },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  photoTitle: { ...typography.label, color: colors.brand.text, marginTop: spacing.sm },
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  count: { ...typography.caption, fontFamily: typography.subtitle.fontFamily, fontWeight: '500', color: colors.brand.textSecondary },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 66,
    paddingVertical: spacing.sm,
    paddingHorizontal: 10,
    backgroundColor: colors.brand.surface,
    borderRadius: 18,
    marginBottom: 4,
  },
  pressed: { opacity: 0.72 },
  byline: { ...typography.caption, color: colors.primary[800], marginTop: spacing.xs },
  copy: { flex: 1, gap: 2 },
  headline: { ...typography.label, fontSize: 15, lineHeight: 21, color: colors.brand.text },
  detail: { ...typography.bodySmall, color: colors.brand.textSecondary },
});
