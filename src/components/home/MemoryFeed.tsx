import { homeAction } from './home-action-styles';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Flag, Images, MessageCircle } from 'lucide-react-native';
import { ShareIcon } from '@/components/ui/ActionIcons';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { EventShareOverlay } from '@/components/events/EventShareSheet';
import { UserAvatar } from '@/components/ui/UserAvatar';
import ReportReasonModal from '@/components/moderation/ReportReasonModal';
import { ReportService } from '@/services/report.service';
import { colors, typography } from '@/constants/theme';
import { MEMORY_PAGE_SIZE, mergeMemoryPage, type TerritoryMemory } from '@/utils/territory-memory';
import { AlbumReactionsService } from '@/services/album-reactions.service';
import type { AlbumReactionType } from '@/utils/album-post-reactions';
import { formatTimeAgo } from '@/utils/relative-time';
import { StoryPager } from './StoryPager';
import { StoryComments } from './StoryComments';

type Props = {
  memories: TerritoryMemory[];
  initialIndex: number;
  userId?: string;
  loadMore: (cursor: TerritoryMemory) => Promise<TerritoryMemory[]>;
  onChanged: () => void;
  onClose: () => void;
  onOpen: (memory: TerritoryMemory) => void;
};

const white = colors.brand.surface;
const reactions = [
  ['love', '❤️', 'J’aime', 'loveCount'],
  ['applause', '👏', 'Bravo', 'applauseCount'],
  ['fire', '🔥', 'Au top', 'fireCount'],
] as const;

function Media({ item }: { item: TerritoryMemory }) {
  const [failed, setFailed] = useState(false);
  if (item.kind !== 'photo') return (
    <LinearGradient style={StyleSheet.absoluteFill} colors={[colors.brand.page, colors.brand.surfaceMuted]} />
  );
  return <>
    {failed ? <View style={styles.empty}><Images color={white} size={44} /></View> :
      <EventCoverImage uri={item.imageUrl} recyclingKey={item.postId} variant="detail"
        contentFit="contain" style={StyleSheet.absoluteFill} onError={() => setFailed(true)} />}
    <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill}
      colors={['rgba(0,0,0,0.65)', 'transparent', 'rgba(0,0,0,0.85)']} locations={[0, 0.4, 1]} />
  </>;
}

function Caption({ item, onOpen, onReport }: { item: TerritoryMemory; onOpen: () => void; onReport?: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [long, setLong] = useState(false);
  const photo = item.kind === 'photo';
  const color = photo ? white : colors.brand.ink;
  const lines = photo ? 3 : 6;
  return (
    <View pointerEvents="box-none" style={styles.caption}>
      <View style={styles.author} pointerEvents="box-none">
        <UserAvatar uri={item.avatarUrl} name={item.authorName} size={38} />
        <View style={styles.grow} pointerEvents="none">
          <Text style={[typography.h6, { color }]} numberOfLines={1}>{item.authorName}</Text>
          <Text style={[typography.caption, { color }]} numberOfLines={1}>
            {[formatTimeAgo(item.publishedAt), item.city].filter(Boolean).join(' · ')}
          </Text>
        </View>
        {onReport && <Pressable style={styles.icon} onPress={onReport} accessibilityRole="button" accessibilityLabel="Signaler ce souvenir">
          <Flag size={18} color={color} />
        </Pressable>}
      </View>
      <View style={[styles.body, photo && styles.bottom]} pointerEvents="box-none">
        {!photo && <Text style={styles.mark} pointerEvents="none" accessibilityLabel={item.rating ? `Note de ${item.rating} sur 5` : 'Témoignage'}>
          {item.rating ? '★'.repeat(item.rating) + '☆'.repeat(5 - item.rating) : '«'}
        </Text>}
        {!!item.body && <ScrollView style={styles.copy} pointerEvents={expanded ? 'auto' : 'none'} scrollEnabled={expanded}>
          <Text style={[photo ? styles.photoText : styles.quote, { color }]}
            onTextLayout={e => { if (e.nativeEvent.lines.length >= lines) setLong(true); }}
            numberOfLines={expanded ? undefined : lines}>{item.body}</Text>
        </ScrollView>}
        {(long || item.body.length > (photo ? 75 : 105) || item.body.split('\n').length > lines) && <Pressable style={styles.more} onPress={() => setExpanded(!expanded)} accessibilityRole="button">
          <Text style={[typography.label, { color }]}>{expanded ? 'Réduire' : 'Lire la suite'}</Text>
        </Pressable>}
      </View>
      <Pressable style={({ pressed }) => [styles.album, homeAction.raised, pressed && homeAction.pressed]} onPress={onOpen} accessibilityRole="button">
        <View style={styles.grow}>
          <Text style={styles.title} numberOfLines={2}>{item.eventTitle}</Text>
          <Text style={styles.link}>Voir l’album</Text>
        </View>
      </Pressable>
    </View>
  );
}

export function MemoryFeed({ memories, initialIndex, loadMore, userId, onChanged, onClose, onOpen }: Props) {
  const router = useRouter();
  const [items, setItems] = useState(memories);
  const [index, setIndex] = useState(initialIndex);
  const [overlay, setOverlay] = useState<'comments' | 'share' | 'report' | null>(null);
  const [more, setMore] = useState(memories.length === MEMORY_PAGE_SIZE && !memories[0]?.legacy);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const dirty = useRef(false);
  const item = items[index];
  const photo = item.kind === 'photo';
  const last = items[items.length - 1];
  const nearEnd = index >= items.length - 3;

  useEffect(() => {
    if (!nearEnd || !more || failed) return;
    let active = true;
    loadMore(last).then(page => {
      if (!active) return;
      const next = mergeMemoryPage(items, page);
      setMore(page.length === MEMORY_PAGE_SIZE && next.length > items.length);
      if (next.length > items.length) setItems(next);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [nearEnd, last, more, failed, loadMore, items]);

  const patch = (change: Partial<TerritoryMemory>) => {
    dirty.current = true;
    setItems(rows => rows.map(row => row.postId === item.postId ? { ...row, ...change } : row));
  };
  const exit = () => {
    if (dirty.current) onChanged();
    onClose();
  };
  const react = async (type: AlbumReactionType) => {
    if (!userId) {
      Alert.alert('Connecte-toi pour réagir', undefined, [
        { text: 'Annuler' }, { text: 'Se connecter', onPress: () => { exit(); router.push('/auth/login'); } },
      ]);
      return;
    }
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    try {
      const result = await AlbumReactionsService.set(item.postId, item.selected === type ? null : type);
      patch({ selected: result.selected, loveCount: result.counts.love, applauseCount: result.counts.applause, fireCount: result.counts.fire });
    } catch {
      Alert.alert('Réaction non enregistrée', 'Réessaie dans un instant.');
    } finally { pending.current = false; setSaving(false); }
  };
  return (
    <StoryPager title="Moments vécus" items={items} index={index} onIndex={setIndex}
      keyFor={row => row.postId} onClose={exit} onBack={overlay ? () => setOverlay(null) : exit}
      locked={!!overlay} renderMedia={row => <Media item={row} />}
      renderCaption={row => <Caption item={row} onOpen={() => { exit(); onOpen(row); }}
        onReport={userId && userId !== row.authorId && !row.legacy ? () => setOverlay('report') : undefined} />}
      overlay={<>
        {overlay === 'comments' && <StoryComments eventId={item.eventId} userId={userId}
          postId={photo ? item.postId : undefined} parentId={photo ? undefined : item.postId}
          onCount={count => { if (count !== item.commentCount) patch({ commentCount: count }); }}
          onExit={exit} onClose={() => setOverlay(null)} />}
        {overlay === 'share' && <EventShareOverlay presentation="overlay" event={{ id: item.eventId, title: item.eventTitle }}
          onClose={() => setOverlay(null)} />}
        {overlay === 'report' && <ReportReasonModal visible onClose={() => setOverlay(null)} onSelect={reason => {
          setOverlay(null);
          const request = photo ? ReportService.media(item.viewKey.slice('submission:'.length), { reason })
            : ReportService.comment(item.postId, { reason });
          void request.then(() => Alert.alert('Signalement envoyé')).catch(() => Alert.alert('Signalement impossible'));
        }} />}
      </>}>
      {failed && nearEnd && <Pressable onPress={() => setFailed(false)} accessibilityRole="button">
        <Text style={styles.retry}>Charger la suite · Réessayer</Text>
      </Pressable>}
      <View style={styles.actions}>
        {photo && reactions.map(([type, emoji, label, count]) => (
          <Pressable key={type} style={[styles.icon, item.selected === type && styles.active]} disabled={saving}
            accessibilityRole="button" accessibilityState={{ selected: item.selected === type }}
            accessibilityLabel={`${label}, ${item[count]}`} onPress={() => void react(type)}>
            <Text style={styles.number}>{emoji} {item[count]}</Text>
          </Pressable>
        ))}
        <Pressable style={styles.icon} onPress={() => setOverlay('comments')}
          accessibilityRole="button" accessibilityLabel={photo ? 'Voir les commentaires' : 'Voir les réponses'}>
          <MessageCircle size={21} color={white} />
          <Text style={styles.number}>{photo ? item.commentCount : `${item.commentCount === 1 ? 'Réponse' : 'Réponses'} · ${item.commentCount}`}</Text>
        </Pressable>
        <Pressable style={styles.icon} onPress={() => setOverlay('share')} accessibilityRole="button" accessibilityLabel="Partager l’événement">
          <ShareIcon size={21} color={white} />
        </Pressable>
      </View>
    </StoryPager>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  caption: { ...StyleSheet.absoluteFillObject, padding: 16 },
  author: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  body: { flex: 1, justifyContent: 'center', paddingVertical: 16 },
  bottom: { justifyContent: 'flex-end' },
  mark: { ...typography.h2, color: colors.primary[800], marginBottom: 8 },
  copy: { flexGrow: 0 },
  quote: { ...typography.h3, lineHeight: 32 },
  photoText: { ...typography.h5 },
  more: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  album: { flexDirection: 'row', alignItems: 'center', backgroundColor: white, borderRadius: 18, padding: 14, gap: 12 },
  title: { ...typography.h6, color: colors.brand.ink },
  link: { ...typography.caption, color: colors.brand.textSecondary, marginTop: 3 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', padding: 10 },
  icon: { minHeight: 44, minWidth: 44, paddingHorizontal: 6, gap: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  active: { backgroundColor: 'rgba(255,255,255,0.18)' },
  number: { ...typography.label, color: white },
  retry: { ...typography.label, color: white, textAlign: 'center', padding: 10 },
});
