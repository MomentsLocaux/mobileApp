import { homeAction } from './home-action-styles';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { EventsService } from '@/services/events.service';
import type { EventWithCreator } from '@/types/database';
import { getEventImageUrls } from '@/utils/event-card-display';
import { StoryHeader } from './StoryHeader';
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

// The feed only contains the contributor's image. Resolve event cards once per
// viewer, in batches, without blocking the feed or bypassing event visibility.
function useMemoryEvents(items: TerritoryMemory[]) {
  const [events, setEvents] = useState<Record<string, EventWithCreator>>({});
  const requested = useRef(new Set<string>());
  useEffect(() => {
    const ids = [...new Set(items.map((item) => item.eventId))].filter((id) => !requested.current.has(id));
    if (!ids.length) return;
    ids.forEach((id) => requested.current.add(id));
    void EventsService.getEventsByIds(ids)
      .then((rows) => {
        setEvents((previous) => ({ ...previous, ...Object.fromEntries(rows.map((row) => [row.id, row])) }));
      })
      .catch(() => {
        ids.forEach((id) => requested.current.delete(id));
      });
  }, [items]);
  return events;
}

function Media({ item, event }: { item: TerritoryMemory; event?: EventWithCreator }) {
  const [failed, setFailed] = useState(false);
  const [failedCover, setFailedCover] = useState('');
  const cover = event && getEventImageUrls(event).find((url) => url !== item.imageUrl);
  const photo = item.kind === 'photo';
  return (
    <View style={styles.mosaic}>
      <View style={styles.eventTile}>
        {cover && cover !== failedCover ? (
          <EventCoverImage
            uri={cover}
            recyclingKey={item.eventId}
            variant="detail"
            style={StyleSheet.absoluteFill}
            onError={() => setFailedCover(cover)}
          />
        ) : (
          <LinearGradient style={styles.empty} colors={[colors.primary[700], colors.brand.ink]}>
            <Images color={white} size={36} />
          </LinearGradient>
        )}
        <StoryHeader event={event} title={item.eventTitle} publishedAt={item.publishedAt} />
      </View>
      <View style={styles.memoryTile}>
        {photo ? (
          <>
            {failed ? (
              <View style={styles.empty}>
                <Images color={white} size={44} />
              </View>
            ) : (
              <>
                <Image
                  source={{ uri: item.imageUrl }}
                  blurRadius={22}
                  resizeMode="cover"
                  style={StyleSheet.absoluteFill}
                />
                <EventCoverImage
                  uri={item.imageUrl}
                  recyclingKey={item.postId}
                  variant="detail"
                  contentFit="contain"
                  style={StyleSheet.absoluteFill}
                  onError={() => setFailed(true)}
                />
              </>
            )}
            <LinearGradient
              style={StyleSheet.absoluteFill}
              colors={['transparent', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.94)']}
              locations={[0.38, 0.72, 1]}
            />
          </>
        ) : (
          <LinearGradient
            style={StyleSheet.absoluteFill}
            colors={[colors.brand.page, colors.brand.surfaceMuted]}
          />
        )}
      </View>
    </View>
  );
}

function Caption({
  item,
  onOpen,
  onAuthor,
  onReport,
}: {
  item: TerritoryMemory;
  onOpen: () => void;
  onAuthor?: () => void;
  onReport?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [long, setLong] = useState(false);
  const photo = item.kind === 'photo';
  const color = photo ? white : colors.brand.ink;
  const lines = photo ? 2 : 4;
  return (
    <View pointerEvents="box-none" style={styles.mosaic}>
      <View pointerEvents="none" style={styles.eventTile} />
      <View pointerEvents="box-none" style={styles.memoryTile}>
        <View pointerEvents="box-none" style={styles.caption}>
          <View style={[styles.body, photo && styles.bottom]} pointerEvents="box-none">
            <ScrollView
              style={styles.copy}
              pointerEvents={expanded ? 'auto' : 'none'}
              scrollEnabled={expanded}
            >
              {!photo && (
                <Text
                  style={styles.mark}
                  accessibilityLabel={item.rating ? `Note de ${item.rating} sur 5` : 'Témoignage'}
                >
                  {item.rating ? '★'.repeat(item.rating) + '☆'.repeat(5 - item.rating) : '«'}
                </Text>
              )}
              {!!item.body && (
                <Text
                  style={[photo ? styles.photoText : styles.quote, { color }]}
                  onTextLayout={(e) => {
                    if (e.nativeEvent.lines.length >= lines) setLong(true);
                  }}
                  numberOfLines={expanded ? undefined : lines}
                >
                  {item.body}
                </Text>
              )}
            </ScrollView>
            {(long || item.body.length > (photo ? 55 : 90) || item.body.split('\n').length > lines) && (
              <Pressable
                style={styles.more}
                onPress={() => setExpanded(!expanded)}
                accessibilityRole="button"
              >
                <Text style={[typography.label, { color }]}>{expanded ? 'Réduire' : 'Lire la suite'}</Text>
              </Pressable>
            )}
          </View>
          <View style={styles.author} pointerEvents="box-none">
            <Pressable
              style={({ pressed }) => [styles.profile, pressed && homeAction.pressed]}
              disabled={!onAuthor}
              accessibilityRole={onAuthor ? 'link' : 'text'}
              accessibilityLabel={onAuthor ? `Voir le profil de ${item.authorName}` : item.authorName}
              onPress={onAuthor}
            >
              <UserAvatar uri={item.avatarUrl} name={item.authorName} size={36} />
              <View style={styles.grow}>
                <Text style={[typography.h6, { color }]} numberOfLines={1}>
                  {item.authorName}
                </Text>
                {!!item.city && (
                  <Text style={[typography.caption, { color }]} numberOfLines={1}>
                    {item.city}
                  </Text>
                )}
              </View>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.album, homeAction.raised, pressed && homeAction.pressed]}
              onPress={onOpen}
              accessibilityRole="button"
              accessibilityLabel="Voir l’album"
            >
              <Images color={colors.brand.ink} size={18} />
              <Text style={styles.link}>Album</Text>
            </Pressable>
            {onReport && (
              <Pressable
                style={styles.icon}
                onPress={onReport}
                accessibilityRole="button"
                accessibilityLabel="Signaler ce souvenir"
              >
                <Flag size={18} color={color} />
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </View>
  );
}

export function MemoryFeed({ memories, initialIndex, loadMore, userId, onChanged, onClose, onOpen }: Props) {
  const router = useRouter();
  const [items, setItems] = useState(memories);
  const events = useMemoryEvents(items);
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
    loadMore(last)
      .then((page) => {
        if (!active) return;
        const next = mergeMemoryPage(items, page);
        setMore(page.length === MEMORY_PAGE_SIZE && next.length > items.length);
        if (next.length > items.length) setItems(next);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [nearEnd, last, more, failed, loadMore, items]);

  const patch = (change: Partial<TerritoryMemory>) => {
    dirty.current = true;
    setItems((rows) => rows.map((row) => (row.postId === item.postId ? { ...row, ...change } : row)));
  };
  const exit = () => {
    if (dirty.current) onChanged();
    onClose();
  };
  const react = async (type: AlbumReactionType) => {
    if (!userId) {
      Alert.alert('Connecte-toi pour réagir', undefined, [
        { text: 'Annuler' },
        {
          text: 'Se connecter',
          onPress: () => {
            exit();
            router.push('/auth/login');
          },
        },
      ]);
      return;
    }
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    try {
      const result = await AlbumReactionsService.set(item.postId, item.selected === type ? null : type);
      patch({
        selected: result.selected,
        loveCount: result.counts.love,
        applauseCount: result.counts.applause,
        fireCount: result.counts.fire,
      });
    } catch {
      Alert.alert('Réaction non enregistrée', 'Réessaie dans un instant.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };
  return (
    <StoryPager
      title="Moments vécus"
      items={items}
      index={index}
      onIndex={setIndex}
      keyFor={(row) => row.postId}
      onClose={exit}
      onBack={overlay ? () => setOverlay(null) : exit}
      locked={!!overlay}
      renderMedia={(row) => <Media item={row} event={events[row.eventId]} />}
      renderCaption={(row) => (
        <Caption
          item={row}
          onOpen={() => {
            exit();
            onOpen(row);
          }}
          onAuthor={
            row.authorId
              ? () => {
                  exit();
                  router.push(`/community/${row.authorId}` as never);
                }
              : undefined
          }
          onReport={userId && userId !== row.authorId && !row.legacy ? () => setOverlay('report') : undefined}
        />
      )}
      overlay={
        <>
          {overlay === 'comments' && (
            <StoryComments
              eventId={item.eventId}
              userId={userId}
              postId={photo ? item.postId : undefined}
              parentId={photo ? undefined : item.postId}
              onCount={(count) => {
                if (count !== item.commentCount) patch({ commentCount: count });
              }}
              onExit={exit}
              onClose={() => setOverlay(null)}
            />
          )}
          {overlay === 'share' && (
            <EventShareOverlay
              presentation="overlay"
              event={{ id: item.eventId, title: item.eventTitle }}
              onClose={() => setOverlay(null)}
            />
          )}
          {overlay === 'report' && (
            <ReportReasonModal
              visible
              onClose={() => setOverlay(null)}
              onSelect={(reason) => {
                setOverlay(null);
                const request = photo
                  ? ReportService.media(item.viewKey.slice('submission:'.length), { reason })
                  : ReportService.comment(item.postId, { reason });
                void request
                  .then(() => Alert.alert('Signalement envoyé'))
                  .catch(() => Alert.alert('Signalement impossible'));
              }}
            />
          )}
        </>
      }
    >
      {failed && nearEnd && (
        <Pressable onPress={() => setFailed(false)} accessibilityRole="button">
          <Text style={styles.retry}>Charger la suite · Réessayer</Text>
        </Pressable>
      )}
      <View style={styles.actions}>
        {photo &&
          reactions.map(([type, emoji, label, count]) => (
            <Pressable
              key={type}
              style={[styles.icon, item.selected === type && styles.active]}
              disabled={saving}
              accessibilityRole="button"
              accessibilityState={{ selected: item.selected === type }}
              accessibilityLabel={`${label}, ${item[count]}`}
              onPress={() => void react(type)}
            >
              <Text style={styles.number}>
                {emoji} {item[count]}
              </Text>
            </Pressable>
          ))}
        <Pressable
          style={styles.icon}
          onPress={() => setOverlay('comments')}
          accessibilityRole="button"
          accessibilityLabel={photo ? 'Voir les commentaires' : 'Voir les réponses'}
        >
          <MessageCircle size={21} color={white} />
          <Text style={styles.number}>
            {photo
              ? item.commentCount
              : `${item.commentCount === 1 ? 'Réponse' : 'Réponses'} · ${item.commentCount}`}
          </Text>
        </Pressable>
        <Pressable
          style={styles.icon}
          onPress={() => setOverlay('share')}
          accessibilityRole="button"
          accessibilityLabel="Partager l’événement"
        >
          <ShareIcon size={21} color={white} />
        </Pressable>
      </View>
    </StoryPager>
  );
}

const styles = StyleSheet.create({
  mosaic: { flex: 1, gap: 4 },
  eventTile: { flex: 4, overflow: 'hidden', borderBottomLeftRadius: 16, borderBottomRightRadius: 16 },
  memoryTile: { flex: 6, overflow: 'hidden', borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  empty: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 22,
  },
  grow: { flex: 1 },
  caption: { flex: 1, paddingHorizontal: 14, paddingVertical: 12 },
  author: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  profile: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  body: { flex: 1, justifyContent: 'center', paddingHorizontal: 6, paddingBottom: 8 },
  bottom: { justifyContent: 'flex-end' },
  mark: { ...typography.h2, color: colors.primary[800], marginBottom: 6 },
  copy: { flexGrow: 0 },
  quote: { ...typography.h4 },
  photoText: { ...typography.body },
  more: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  album: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brand.secondary,
    borderRadius: 22,
    minHeight: 44,
    paddingHorizontal: 12,
    gap: 6,
  },
  link: { ...typography.label, color: colors.brand.ink },
  actions: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', padding: 10 },
  icon: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 6,
    gap: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  active: { backgroundColor: 'rgba(255,255,255,0.18)' },
  number: { ...typography.label, color: white },
  retry: { ...typography.label, color: white, textAlign: 'center', padding: 10 },
});
