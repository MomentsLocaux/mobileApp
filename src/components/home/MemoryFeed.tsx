import { homeAction } from './home-action-styles';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Flag, Images, MessageCircle } from 'lucide-react-native';
import { ShareIcon } from '@/components/ui/ActionIcons';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { mayShareEvent } from '@/utils/event-share-message';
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
import { PostcardMark, PostcardPaper } from './MemoryPostcard';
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

function eventCover(item: TerritoryMemory, event?: EventWithCreator) {
  return event && getEventImageUrls(event).find((url) => url !== item.imageUrl);
}

function Backdrop({ uri }: { uri?: string }) {
  return (
    <View style={styles.backdrop}>
      {!!uri && <Image source={{ uri }} blurRadius={32} resizeMode="cover" style={StyleSheet.absoluteFill} />}
      <LinearGradient
        style={StyleSheet.absoluteFill}
        colors={['rgba(0,0,0,0.2)', 'rgba(0,0,0,0.36)', 'rgba(0,0,0,0.90)']}
      />
    </View>
  );
}

function PrintImage({ uri, id }: { uri: string; id: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={styles.picture}>
      {failed ? (
        <Images color={colors.brand.textSecondary} size={32} />
      ) : (
        <EventCoverImage
          uri={uri}
          recyclingKey={id}
          variant="detail"
          contentFit="contain"
          style={StyleSheet.absoluteFill}
          onError={() => setFailed(true)}
        />
      )}
    </View>
  );
}

function Caption({
  item,
  event,
  onOpen,
  onAuthor,
  onReport,
}: {
  item: TerritoryMemory;
  event?: EventWithCreator;
  onOpen: () => void;
  onAuthor?: () => void;
  onReport?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [long, setLong] = useState(false);
  const photo = item.kind === 'photo';
  const cover = eventCover(item, event);
  const lines = photo ? 2 : 4;
  const canExpand = long || item.body.length > (photo ? 55 : 90) || item.body.split('\n').length > lines;
  return (
    <View pointerEvents="box-none" style={styles.layout}>
      <StoryHeader event={event} title={item.eventTitle} publishedAt={item.publishedAt} />
      <View pointerEvents="box-none" style={styles.collage}>
        {!!cover && (
          <View pointerEvents="none" style={[styles.print, styles.backPrint]}>
            <PrintImage key={cover} uri={cover} id={item.eventId} />
            <View style={styles.tape} />
          </View>
        )}
        <View
          pointerEvents="box-none"
          style={[
            styles.print,
            styles.frontPrint,
            !cover && styles.solo,
            !photo && styles.note,
            expanded && styles.expanded,
          ]}
        >
          {!photo && <PostcardPaper rated={item.rating != null} />}
          {photo && (
            <View style={styles.grow} pointerEvents="none">
              <PrintImage uri={item.imageUrl} id={item.postId} />
            </View>
          )}
          {(!photo || !!item.body) && (
            <View pointerEvents="box-none" style={photo ? styles.legend : styles.message}>
              <ScrollView
                style={styles.copy}
                pointerEvents={expanded || !photo ? 'auto' : 'none'}
                scrollEnabled={expanded || !photo}
                alwaysBounceVertical={false}
              >
                {!photo && <PostcardMark rating={item.rating} standalone={!item.body} />}
                {!!item.body && (
                  <Text
                    style={photo ? styles.photoText : styles.quote}
                    onTextLayout={(e) => {
                      if (e.nativeEvent.lines.length >= lines) setLong(true);
                    }}
                    numberOfLines={expanded ? undefined : lines}
                  >
                    {item.body}
                  </Text>
                )}
              </ScrollView>
              {canExpand && (
                <Pressable
                  hitSlop={6}
                  style={styles.more}
                  onPress={() => setExpanded(!expanded)}
                  accessibilityRole="button"
                >
                  <Text style={styles.moreText}>{expanded ? 'Réduire' : 'Lire la suite'}</Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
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
            <Text style={[typography.h6, { color: white }]} numberOfLines={1}>
              {item.authorName}
            </Text>
            {!!item.city && (
              <Text style={[typography.caption, { color: white }]} numberOfLines={1}>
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
            <Flag size={18} color={white} />
          </Pressable>
        )}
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
  const shareEvent = events[item.eventId];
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
      renderMedia={(row) => <Backdrop uri={eventCover(row, events[row.eventId]) || row.imageUrl} />}
      renderCaption={(row) => (
        <Caption
          item={row}
          event={events[row.eventId]}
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
          {overlay === 'share' && shareEvent && (
            <EventShareOverlay
              presentation="overlay"
              event={shareEvent}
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
        {shareEvent && mayShareEvent(shareEvent) && (
          <Pressable
            style={styles.icon}
            onPress={() => setOverlay('share')}
            accessibilityRole="button"
            accessibilityLabel="Partager l’événement"
          >
            <ShareIcon size={21} color={white} />
          </Pressable>
        )}
      </View>
    </StoryPager>
  );
}

const styles = StyleSheet.create({
  layout: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: colors.primary[800] },
  collage: {
    flex: 1,
    marginTop: -10,
    marginBottom: 22,
    maxWidth: 420,
    width: '88%',
    alignSelf: 'center',
  },
  print: {
    width: '87%',
    backgroundColor: white,
    padding: 8,
    borderRadius: 4,
    shadowColor: colors.brand.ink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 9,
    elevation: 5,
  },
  // Keep the overlap on the paper margin, clear of the event photograph.
  backPrint: { flex: 1, paddingBottom: 32, transform: [{ rotate: '-4deg' }] },
  tape: {
    position: 'absolute',
    top: -8,
    left: '32%',
    width: '36%',
    height: 19,
    backgroundColor: 'rgba(244,235,202,0.78)',
    transform: [{ rotate: '2deg' }],
  },
  frontPrint: {
    flex: 1.15,
    marginTop: -12,
    alignSelf: 'flex-end',
    transform: [{ rotate: '3deg' }],
    elevation: 8,
  },
  solo: { width: '96%', alignSelf: 'center', marginTop: 0, transform: [{ rotate: '1deg' }] },
  expanded: { flex: 2, transform: [{ rotate: '0deg' }] },
  picture: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.page,
    overflow: 'hidden',
  },
  note: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  message: { flex: 1, justifyContent: 'center' },
  legend: { maxHeight: '58%', paddingTop: 5, paddingHorizontal: 4 },
  grow: { flex: 1 },
  author: { flexDirection: 'row', gap: 4, alignItems: 'center', paddingHorizontal: 14, paddingBottom: 12 },
  profile: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  copy: { flexGrow: 0, flexShrink: 1 },
  quote: { ...typography.h5, color: colors.brand.ink },
  photoText: { ...typography.bodySmall, color: colors.brand.ink },
  more: { minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' },
  moreText: { ...typography.label, color: colors.primary[800] },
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
