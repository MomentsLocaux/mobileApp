import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Activity, CalendarPlus, ChevronRight, Clock, Heart, Images, RefreshCw, Users } from 'lucide-react-native';
import { MemoryFeed } from './MemoryFeed';
import { HomeMapAction } from './HomeMapAction';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { colors, spacing, typography } from '@/constants/theme';
import type { TerritoryMemory, TerritoryPulseItem } from '@/services/territory-signals.service';
import type { SocialSignal } from '@/utils/home-feed';
import { memoryPreview } from '@/utils/territory-memory';
import { formatTerritoryPulse } from '@/utils/territory-pulse';

type Props = {
  memories: TerritoryMemory[];
  memoryError: boolean;
  onRetry: () => Promise<void>;
  userId?: string;
  loadMore: (cursor: TerritoryMemory) => Promise<TerritoryMemory[]>;
  onChanged: () => void;
  items: TerritoryPulseItem[];
  now: Date;
  social: SocialSignal | null;
  onOpenMemory: (memory: TerritoryMemory) => void;
  onOpenPulse: (item: TerritoryPulseItem) => void;
  onOpenSocial: () => void;
  onSeeAll: () => void;
};

const icons = {
  starting_soon: Clock,
  new_event: CalendarPlus,
  memory: Images,
  interest: Heart,
} as const;

const reactionBadges = [
  ['loveCount', '❤️', 'j’aime'],
  ['applauseCount', '👏', 'bravo'],
  ['fireCount', '🔥', 'au top'],
  ['commentCount', '💬', 'commentaires'],
] as const;

function MemoryPhoto({ memory, width, onOpen }: { memory: TerritoryMemory; width: number; onOpen: (memory: TerritoryMemory) => void }) {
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
  memories, memoryError, onRetry, userId, loadMore, onChanged, items, now, social, onOpenMemory, onOpenPulse, onOpenSocial, onSeeAll,
}: Props) {
  const [retrying, setRetrying] = useState(false);
  const { width } = useWindowDimensions();
  const [viewing, setViewing] = useState<{ items: TerritoryMemory[]; index: number } | null>(null);
  const preview = useMemo(() => memoryPreview(memories), [memories]);
  const lines = useMemo(() => items.flatMap(item => {
    const line = formatTerritoryPulse(item, now);
    return line ? [{ item, line }] : [];
  }), [items, now]);
  const hasPulse = lines.length > 0 || Boolean(social);
  if (!memories.length && !memoryError && !hasPulse && !viewing) return null;

  const available = width - spacing.l * 2;
  const cardWidth = Math.min(148, Math.round(available * 0.41));

  const textRow = (entry: (typeof lines)[number]) => {
    const { item, line } = entry;
    const Icon = icons[item.kind];
    const meta = line.meta ? line.meta.replaceAll(' ', '\u00a0') : '';
    return (
      <Pressable
        key={`${item.kind}:${item.eventId}:${item.postId ?? ''}`}
        accessibilityRole="button"
        accessibilityLabel={[line.headline, line.detail, line.meta].filter(Boolean).join('. ')}
        onPress={() => onOpenPulse(item)}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <View style={[styles.icon, item.kind === 'interest' && styles.heart, item.kind === 'starting_soon' && styles.time]}>
          <Icon size={21} color={item.kind === 'interest' ? colors.brand.error : item.kind === 'starting_soon' ? colors.info[700] : colors.primary[800]} /></View>
        <View style={styles.copy}>
          <Text style={styles.headline} numberOfLines={2}>{line.headline}</Text>
          <Text style={styles.detail} numberOfLines={2}>
            {line.detail}{meta ? <Text style={styles.meta}>{` · ${meta}`}</Text> : null}
          </Text>
        </View>
        <ChevronRight size={18} color={colors.brand.textSecondary} />
      </Pressable>
    );
  };

  return (
    <View style={styles.section}>
      {viewing && <MemoryFeed memories={viewing.items} initialIndex={viewing.index} userId={userId}
        loadMore={loadMore} onChanged={onChanged} onClose={() => setViewing(null)}
        onOpen={memory => { setViewing(null); onOpenMemory(memory); }} />}
      {memories.length > 0 ? (
        <View style={styles.block}>
          <View style={styles.header}>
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
              <MemoryPhoto key={memory.postId} memory={memory} width={cardWidth} onOpen={() => setViewing({ items: memories, index: memories.indexOf(memory) })} />
            ))}
          </ScrollView>
        </View>
      ) : null}
      {memoryError && (
        <View style={styles.header}>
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
      {hasPulse ? (
        <View style={styles.header}>
          <Activity size={26} color={colors.primary[800]} />
          <Text style={styles.title} accessibilityRole="header">Le pouls local</Text>
          <HomeMapAction accessibilityLabel="Voir les sorties du pouls sur la carte" onPress={onSeeAll} />
        </View>
      ) : null}
      {lines.map(textRow)}
      {social ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${social.caption}, ${social.title}`}
          onPress={onOpenSocial}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={styles.icon}><Users size={21} color={colors.primary[800]} /></View>
          <View style={styles.copy}>
            <Text style={styles.headline} numberOfLines={2}>{social.caption}</Text>
            <Text style={styles.detail} numberOfLines={2}>{social.title}</Text>
          </View>
          <ChevronRight size={18} color={colors.brand.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: spacing.l, gap: spacing.xs },
  header: { gap: spacing.sm, flexDirection: 'row', alignItems: 'center', minHeight: 44 },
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
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.brand.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  time: { backgroundColor: colors.info[50] },
  heart: { backgroundColor: colors.error[50] },
  copy: { flex: 1, gap: 2 },
  headline: { ...typography.label, fontSize: 15, lineHeight: 21, color: colors.brand.text },
  detail: { ...typography.bodySmall, color: colors.brand.textSecondary },
  meta: { color: colors.brand.textSecondary },
});
