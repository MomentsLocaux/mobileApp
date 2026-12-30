import { homeAction } from './home-action-styles';
import type { FriendHint } from '@/utils/home-friends';
import { FriendHintLine } from './FriendHintLine';
import type { Mention } from '@/utils/comment-mentions';
import { MentionInput } from '@/components/events/CommentMentions';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StoryPager } from './StoryPager';
import { StoryComments } from './StoryComments';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MessageCircle, Send } from 'lucide-react-native';
import { DateIcon, HeartIcon, LocationIcon, ShareIcon } from '@/components/ui/ActionIcons';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { EventShareOverlay } from '@/components/events/EventShareSheet';
import { features } from '@/config/features';
import { colors, typography } from '@/constants/theme';
import { CommentsService } from '@/services/comments.service';
import { EventsService } from '@/services/events.service';
import type { EventWithCreator } from '@/types/database';
import {
  getEventImageUrls,
  getEventLocationLabel,
  getEventPriceLabel,
  isMeaningfulPriceLabel,
} from '@/utils/event-card-display';
import { formatEventCardRangeLine } from '@/utils/event-card-meta';
import { isHomeEventEligible } from '@/utils/home-feed';

import { StoryHeader, usePublicationColor } from './StoryHeader';
import { LUMIA_AVATAR_LOCAL } from '@/constants/lumia';
import { markDiscoveryView } from '@/store/discoveryViews';
import { useMomentPress } from '@/components/search/useMomentPress';
import { HideMomentProvider } from '@/components/search/HideMoment';
import { AnalyticsService } from '@/services/analytics.service';
import { PAGE_SIZE, publicationPosition } from '@/utils/publications';

export type PublicationSelection = {
  remaining: string[];
  events: EventWithCreator[];
  index: number;
  userId?: string;
};
type Props = {
  hidden: ReadonlySet<string>;
  onAll: () => void;
  onLumia?: () => void;
  onWiden?: () => void;
  hints?: Record<string, FriendHint>;
  selection: PublicationSelection;
  isHearted: (id: string) => boolean;
  pendingHearts: ReadonlySet<string>;
  onToggleHeart: (event: EventWithCreator) => void;
  onOpen: (event: EventWithCreator) => void;
  onClose: () => void;
};

const white = colors.brand.surface;
const accent = colors.brand.secondary;

function track(metric: string, count = 1) {
  AnalyticsService.track('home_new_discoveries_opened', { metric, count });
}

function StoryImage({
  event,
  step,
  like,
  active,
}: {
  event: EventWithCreator;
  step: (delta: number) => void;
  like: () => void;
  active: boolean;
}) {
  const color = usePublicationColor(event);
  const tap = useRef<ReturnType<typeof setTimeout> | null>(null);
  const side = useRef(1);
  const width = useRef(0);
  useEffect(
    () => () => {
      if (tap.current) clearTimeout(tap.current);
      tap.current = null;
    },
    [active],
  );
  const { handlers, outline } = useMomentPress(
    event,
    () => {
      if (!active) return;
      if (tap.current) {
        clearTimeout(tap.current);
        tap.current = null;
        like();
        return;
      }
      const delta = side.current;
      tap.current = setTimeout(() => {
        tap.current = null;
        step(delta);
      }, 250);
    },
    22,
    color,
  );
  const uri = getEventImageUrls(event)[0];
  const [failed, setFailed] = useState(false);
  return (
    <Pressable
      {...handlers}
      style={StyleSheet.absoluteFill}
      accessibilityRole="imagebutton"
      accessibilityLabel={event.title}
      accessibilityHint="Touche à gauche ou à droite pour naviguer, deux fois pour aimer, ou maintiens pour masquer."
      onLayout={(e) => {
        width.current = e.nativeEvent.layout.width;
      }}
      onPressIn={(e) => {
        side.current = e.nativeEvent.locationX < width.current / 2 ? -1 : 1;
        handlers.onPressIn(e);
      }}
    >
      {uri && !failed ? (
        <>
          <Image source={{ uri }} blurRadius={22} resizeMode="cover" style={StyleSheet.absoluteFill} />
          <EventCoverImage
            uri={uri}
            recyclingKey={event.id}
            variant="detail"
            contentFit="contain"
            style={StyleSheet.absoluteFill}
            onError={() => setFailed(true)}
          />
        </>
      ) : (
        <LinearGradient style={styles.fallback} colors={[colors.primary[700], colors.brand.ink]}>
          <DateIcon size={68} color={white} strokeWidth={1.3} />
        </LinearGradient>
      )}
      <LinearGradient
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        colors={['transparent', 'rgba(0,0,0,0.50)', 'rgba(0,0,0,0.94)']}
        locations={[0.38, 0.68, 1]}
      />
      {outline}
    </Pressable>
  );
}

function StoryCaption({
  event,
  onOpen,
  hint,
}: {
  hint?: FriendHint;
  event: EventWithCreator;
  onOpen: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const description = event.description?.trim();
  const location = getEventLocationLabel(event);
  const price = getEventPriceLabel(event);
  return (
    <View pointerEvents="box-none" style={styles.storyLayout}>
      <StoryHeader event={event} title={event.title} publishedAt={event.published_at} />
      <View
        pointerEvents={expanded ? 'auto' : 'box-none'}
        style={[styles.caption, expanded && styles.expanded]}
      >
        <ScrollView
          pointerEvents={expanded ? 'auto' : 'none'}
          nestedScrollEnabled
          scrollEnabled={expanded}
          showsVerticalScrollIndicator={expanded}
        >
          <View style={styles.meta}>
            <DateIcon size={16} color={white} />
            <Text style={styles.text}>{formatEventCardRangeLine(event)}</Text>
            {isMeaningfulPriceLabel(price) && <Text style={styles.price}>{price}</Text>}
          </View>
          {!!location && (
            <View style={styles.meta}>
              <LocationIcon size={16} color={white} />
              <Text numberOfLines={2} style={styles.text}>
                {location}
              </Text>
            </View>
          )}
          <FriendHintLine hint={hint} dark />
          {!!description && (
            <Text style={styles.description} numberOfLines={expanded ? undefined : 2}>
              {description}
            </Text>
          )}
        </ScrollView>
        <View style={styles.row}>
          {!!description && (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              style={styles.more}
              onPress={() => setExpanded(!expanded)}
            >
              <Text style={styles.label}>{expanded ? 'Réduire' : 'Description'}</Text>
            </Pressable>
          )}
          <Pressable
            style={({ pressed }) => [styles.details, homeAction.raised, pressed && homeAction.pressed]}
            accessibilityRole="button"
            onPress={onOpen}
          >
            <Text style={styles.detailsLabel}>Découvrir ce moment</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// Keep the selected order stable while the home feed refreshes in the background.
export function PublicationViewer({
  selection,
  hints,
  hidden,
  onAll,
  onWiden,
  onLumia,
  isHearted,
  pendingHearts,
  onToggleHeart,
  onOpen,
  onClose,
}: Props) {
  const { userId } = selection;
  const [loaded, setLoaded] = useState(selection.events);
  const [remaining, setRemaining] = useState(selection.remaining);
  const [failed, setFailed] = useState(false);
  const [moving, setMoving] = useState(false);
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => listener.remove();
  }, []);
  const [cursor, setCursor] = useState(selection.index);
  const { events, index, positions } = React.useMemo(
    () => publicationPosition(loaded, cursor, hidden),
    [loaded, cursor, hidden],
  );
  const [details, setDetails] = useState<Record<string, EventWithCreator>>({});
  const [mentions, setMentions] = useState<Record<string, Mention[]>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<string>();
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const [sharing, setSharing] = useState<EventWithCreator | null>(null);
  const [typing, setTyping] = useState(false);
  const router = useRouter();
  const [comments, setComments] = useState(false);
  const atEnd = index >= events.length;
  const card = events[index] ?? loaded[loaded.length - 1];
  const paused = moving || !active || !!sharing || comments || atEnd;
  const viewedIndex = useRef(-1);
  useEffect(() => {
    viewedIndex.current = -1;
  }, [index, card.id]);
  useEffect(() => {
    if (paused || hidden.has(card.id) || viewedIndex.current === index) return;
    const timeout = setTimeout(() => {
      viewedIndex.current = index;
      markDiscoveryView(card.id, 'carousel');
      track('publication_view', index + 1);
    }, 2000);
    return () => clearTimeout(timeout);
  }, [paused, card.id, index, hidden]);
  const needMore = index >= events.length - 4 && remaining.length > 0;
  useEffect(() => {
    if (!needMore || failed) return;
    let live = true;
    const ids = remaining.slice(0, PAGE_SIZE).filter((id) => !hidden.has(id));
    void EventsService.getEventsByIds(ids)
      .then((items) => {
        if (!live) return;
        const byId = new Map(
          items.filter((item) => isHomeEventEligible(item, new Date())).map((item) => [item.id, item]),
        );
        setLoaded((previous) => [...previous, ...ids.flatMap((id) => byId.get(id) ?? [])]);
        setRemaining((previous) => previous.slice(PAGE_SIZE));
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [needMore, remaining, hidden, failed]);
  const event = details[card.id] ?? card;
  const draft = drafts[event.id] ?? '';
  const liked = isHearted(event.id);
  const wasLiked = useRef({ id: event.id, liked });
  useEffect(() => {
    if (wasLiked.current.id === event.id && !wasLiked.current.liked && liked) track('publication_heart');
    wasLiked.current = { id: event.id, liked };
  }, [event.id, liked]);

  useEffect(() => {
    // The light card projection normally omits the description.
    if (atEnd || card.description?.trim() || details[card.id]) return;
    let active = true;
    void EventsService.getById(card.id)
      .then((full) => {
        if (active && full && isHomeEventEligible(full, new Date())) {
          setDetails((prev) => ({
            ...prev,
            [card.id]: { ...full, published_at: full.published_at ?? card.published_at },
          }));
        }
      })
      .catch(() => {
        /* Keep the original card and detail link available offline. */
      });
    return () => {
      active = false;
    };
  }, [atEnd, card, details]);

  useEffect(() => {
    const listener = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => listener.remove();
  }, []);

  const signIn = () =>
    Alert.alert('Connecte-toi', 'Connecte-toi pour masquer ou aimer une sortie, ou écrire dans son album.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Se connecter',
        onPress: () => {
          onClose();
          router.push('/auth/login' as never);
        },
      },
    ]);

  const submit = async () => {
    const message = draft.trim();
    if (!userId || !message || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    try {
      await CommentsService.create(event.id, userId, draft, null, null, mentions[event.id]);
      setMentions((prev) => ({ ...prev, [event.id]: [] }));
      setDrafts((prev) => ({ ...prev, [event.id]: '' }));
      setSent(event.id);
      setTyping(false);
      Keyboard.dismiss();
    } catch {
      Alert.alert('Commentaire non publié', 'Ton texte est conservé. Réessaie dans un instant.');
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const exitTo = (go: () => void) => {
    onClose();
    go();
  };
  const action = (label: string, go: () => void) => (
    <Pressable style={styles.endAction} accessibilityRole="button" onPress={go}>
      <Text style={styles.detailsLabel}>{label}</Text>
    </Pressable>
  );
  const end = (
    <View style={styles.end}>
      <Image source={LUMIA_AVATAR_LOCAL} style={{ width: 80, height: 80, borderRadius: 40 }} />
      <Text accessibilityRole="header" style={styles.title}>
        {failed ? 'Chargement interrompu' : remaining.length ? 'Chargement…' : 'Fin des nouveautés'}
      </Text>
      {failed && action('Réessayer', () => setFailed(false))}
      {(!remaining.length || failed) && (
        <>
          {action('Explorer toutes les sorties', () => exitTo(onAll))}
          {onWiden && action('Élargir la zone', () => exitTo(onWiden))}
          {onLumia && action('Les idées de Lumia', () => exitTo(onLumia))}
        </>
      )}
    </View>
  );
  return (
    <HideMomentProvider user={userId} guest={signIn} onHidden={() => track('publication_hidden')}>
      <StoryPager<EventWithCreator | null>
        title="Quoi de neuf ?"
        items={[...events, null]}
        keyFor={(item) => item?.id ?? 'end'}
        index={index}
        onIndex={(next) => setCursor(positions[next] ?? loaded.length)}
        pageRevision={loaded.length - events.length}
        onMoving={setMoving}
        endPage
        onClose={onClose}
        busy={typing || sending}
        locked={!!sharing || comments}
        onBack={comments ? () => setComments(false) : sharing ? () => setSharing(null) : onClose}
        renderMedia={(item, step) =>
          item ? (
            <StoryImage
              event={item}
              step={step}
              active={!paused && item.id === card.id}
              like={() => {
                if (!isHearted(item.id) && !pendingHearts.has(item.id)) {
                  if (userId) onToggleHeart(item);
                  else signIn();
                }
              }}
            />
          ) : (
            end
          )
        }
        renderCaption={(item) =>
          item &&
          !typing && (
            <StoryCaption
              hint={hints?.[item.id]}
              event={details[item.id] ?? item}
              onOpen={() => {
                track('publication_detail', index + 1);
                onClose();
                onOpen(details[item.id] ?? item);
              }}
            />
          )
        }
        overlay={
          <>
            {sharing && (
              <EventShareOverlay event={sharing} presentation="overlay" onClose={() => setSharing(null)} />
            )}
            {comments && (
              <StoryComments
                eventId={event.id}
                userId={userId}
                onClose={() => setComments(false)}
                onExit={onClose}
              />
            )}
          </>
        }
      >
        {!atEnd && (
          <>
            {features.eventAlbum && (typing || sent === event.id) && (
              <Text accessibilityLiveRegion="polite" style={styles.hint}>
                {typing ? 'Commentaire public dans l’album' : 'Commentaire publié dans l’album'}
              </Text>
            )}
            <View style={styles.actions}>
              {features.eventAlbum &&
                (userId ? (
                  <MentionInput
                    inline
                    key={event.id}
                    mentions={mentions[event.id] ?? []}
                    onMentionsChange={(items) => setMentions((prev) => ({ ...prev, [event.id]: items }))}
                    value={draft}
                    style={styles.input}
                    placeholder={features.socialPeers ? 'Commenter · @ami' : 'Commenter dans l’album'}
                    placeholderTextColor={colors.brand.surfaceMuted}
                    accessibilityLabel="Commentaire public dans l’album"
                    multiline
                    maxLength={1000}
                    editable={!sending}
                    onFocus={() => setTyping(true)}
                    onBlur={() => setTyping(false)}
                    onChangeText={(value) => {
                      setSent(undefined);
                      setDrafts((prev) => ({ ...prev, [event.id]: value }));
                    }}
                  />
                ) : (
                  <Pressable accessibilityRole="button" style={styles.input} onPress={signIn}>
                    <Text style={styles.text}>Commenter dans l’album</Text>
                  </Pressable>
                ))}
              {draft.trim() ? (
                <Pressable
                  style={styles.icon}
                  accessibilityRole="button"
                  accessibilityLabel="Publier dans l’album"
                  disabled={sending}
                  onPress={submit}
                >
                  <Send color={sending ? white : accent} size={24} />
                </Pressable>
              ) : (
                <>
                  {features.eventAlbum && (
                    <Pressable
                      style={styles.icon}
                      accessibilityRole="button"
                      accessibilityLabel="Voir les commentaires"
                      onPress={() => {
                        Keyboard.dismiss();
                        setComments(true);
                      }}
                    >
                      <MessageCircle color={white} size={22} />
                    </Pressable>
                  )}
                  <Pressable
                    style={styles.icon}
                    accessibilityRole="button"
                    accessibilityLabel={liked ? 'Retirer des favoris' : 'Aimer cet événement'}
                    accessibilityState={{ selected: liked }}
                    disabled={pendingHearts.has(event.id)}
                    onPress={() => (userId ? onToggleHeart(event) : signIn())}
                  >
                    <HeartIcon
                      color={liked ? colors.brand.error : white}
                      fill={liked ? colors.brand.error : 'transparent'}
                      size={25}
                    />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Partager cet événement"
                    style={styles.icon}
                    onPress={() => {
                      Keyboard.dismiss();
                      track('publication_share_open');
                      setSharing(event);
                    }}
                  >
                    <ShareIcon color={white} size={23} />
                  </Pressable>
                </>
              )}
            </View>
          </>
        )}
      </StoryPager>
    </HideMomentProvider>
  );
}

const styles = StyleSheet.create({
  end: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 20 },
  endAction: {
    minHeight: 46,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: accent,
    paddingHorizontal: 18,
    borderRadius: 24,
  },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  fallback: { ...StyleSheet.absoluteFillObject, alignItems: 'center', paddingTop: '22%' },
  storyLayout: { flex: 1, justifyContent: 'space-between' },
  caption: { flexShrink: 1, paddingHorizontal: 20, paddingVertical: 16, gap: 12 },
  price: { ...typography.label, color: white, marginLeft: 'auto', maxWidth: '42%' },
  expanded: { backgroundColor: 'rgba(0,0,0,0.72)', borderRadius: 20 },
  title: { ...typography.h3, color: white, marginBottom: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 5 },
  text: { ...typography.bodySmall, color: white, flexShrink: 1 },
  description: { ...typography.body, color: white, marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  more: { minHeight: 44, justifyContent: 'center', flexShrink: 1 },
  label: { ...typography.label, color: white, textDecorationLine: 'underline' },
  details: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    marginLeft: 'auto',
    paddingHorizontal: 16,
    minHeight: 44,
    backgroundColor: accent,
    borderRadius: 24,
  },
  detailsLabel: { ...typography.label, color: colors.brand.onAccent },
  actions: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 4 },
  input: {
    ...typography.bodySmall,
    color: white,
    minHeight: 46,
    maxHeight: 112,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    borderRadius: 23,
    justifyContent: 'center',
  },
  hint: { ...typography.caption, color: white, marginLeft: 18, marginTop: 8 },
});
