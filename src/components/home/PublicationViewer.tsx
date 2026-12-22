import { homeAction } from './home-action-styles';
import type { FriendHint } from '@/utils/home-friends';
import { FriendHintLine } from './FriendHintLine';
import type { Mention } from '@/utils/comment-mentions';
import { MentionInput } from '@/components/events/CommentMentions';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { getEventImageUrls, getEventLocationLabel } from '@/utils/event-card-display';
import { formatEventCardRangeLine } from '@/utils/event-card-meta';
import { isHomeEventEligible } from '@/utils/home-feed';

export type PublicationSelection = { events: EventWithCreator[]; index: number; userId?: string };
type Props = {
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

function StoryImage({ event }: { event: EventWithCreator }) {
  const uri = getEventImageUrls(event)[0];
  const [failed, setFailed] = useState(false);
  return uri && !failed ? (
    <EventCoverImage uri={uri} recyclingKey={event.id} variant="detail" style={StyleSheet.absoluteFill}
      onError={() => setFailed(true)} />
  ) : (
    <LinearGradient style={styles.fallback} colors={[colors.primary[700], colors.brand.ink]}>
      <DateIcon size={68} color={white} strokeWidth={1.3} />
    </LinearGradient>
  );
}

function StoryCaption({ event, onOpen, hint }: {
  hint?: FriendHint;
  event: EventWithCreator;
  onOpen: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const description = event.description?.trim();
  const location = getEventLocationLabel(event);
  return (
    <View pointerEvents={expanded ? 'auto' : 'box-none'} style={[styles.caption, expanded && styles.expanded]}>
      <ScrollView pointerEvents={expanded ? 'auto' : 'none'} nestedScrollEnabled scrollEnabled={expanded} showsVerticalScrollIndicator={expanded}>
        <Text style={styles.title} numberOfLines={expanded ? undefined : 2}>{event.title}</Text>
        <View style={styles.meta}><DateIcon size={16} color={white} /><Text style={styles.text}>{formatEventCardRangeLine(event)}</Text></View>
        {!!location && <View style={styles.meta}><LocationIcon size={16} color={white} /><Text numberOfLines={2} style={styles.text}>{location}</Text></View>}
        <FriendHintLine hint={hint} dark />
        {!!description && <Text style={styles.description} numberOfLines={expanded ? undefined : 2}>{description}</Text>}
      </ScrollView>
      <View style={styles.row}>
        {!!description && <Pressable accessibilityRole="button" accessibilityState={{ expanded }} style={styles.more}
          onPress={() => setExpanded(!expanded)}>
          <Text style={styles.label}>{expanded ? 'Réduire' : 'Description'}</Text>
        </Pressable>}
        <Pressable style={({ pressed }) => [styles.details, homeAction.raised, pressed && homeAction.pressed]} accessibilityRole="button" onPress={onOpen}>
          <Text style={styles.detailsLabel}>Voir la fiche</Text>
        </Pressable>
      </View>
    </View>
  );
}

// Keep the selected order stable while the home feed refreshes in the background.
export function PublicationViewer({ selection, hints, isHearted, pendingHearts, onToggleHeart, onOpen, onClose }: Props) {
  const { events, userId } = selection;
  const [index, setIndex] = useState(selection.index);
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
  const card = events[index];
  const event = details[card.id] ?? card;
  const draft = drafts[event.id] ?? '';
  const liked = isHearted(event.id);

  useEffect(() => {
    // The light card projection normally omits the description.
    if (card.description?.trim() || details[card.id]) return;
    let active = true;
    void EventsService.getById(card.id).then(full => {
      if (active && full && isHomeEventEligible(full, new Date())) {
        setDetails(prev => ({ ...prev, [card.id]: full }));
      }
    }).catch(() => { /* Keep the original card and detail link available offline. */ });
    return () => { active = false; };
  }, [card, details]);

  useEffect(() => {
    const listener = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => listener.remove();
  }, []);

  const signIn = () => Alert.alert('Connecte-toi', 'Pour aimer une sortie ou écrire dans son album, connecte-toi à Moments Locaux.', [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Se connecter', onPress: () => { onClose(); router.push('/auth/login' as never); } },
  ]);

  const submit = async () => {
    const message = draft.trim();
    if (!userId || !message || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    try {
      await CommentsService.create(event.id, userId, draft, null, null, mentions[event.id]);
      setMentions(prev => ({ ...prev, [event.id]: [] }));
      setDrafts(prev => ({ ...prev, [event.id]: '' }));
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

  return (
    <StoryPager title="Nouveautés" items={events} keyFor={item => item.id} index={index} onIndex={setIndex}
      onClose={onClose} busy={typing || sending} locked={!!sharing || comments}
      onBack={comments ? () => setComments(false) : sharing ? () => setSharing(null) : onClose}
      renderMedia={item => <>
        <StoryImage event={details[item.id] ?? item} />
        <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill}
          colors={['transparent', 'rgba(0,0,0,0.42)', 'rgba(0,0,0,0.92)']} locations={[0.2, 0.57, 1]} />
      </>}
      renderCaption={item => !typing && <StoryCaption hint={hints?.[item.id]} event={details[item.id] ?? item}
        onOpen={() => { onClose(); onOpen(details[item.id] ?? item); }} />}
      overlay={<>
        {sharing && <EventShareOverlay event={sharing} presentation="overlay" onClose={() => setSharing(null)} />}
        {comments && <StoryComments eventId={event.id} userId={userId} onClose={() => setComments(false)} onExit={onClose} />}
      </>}>
      {features.eventAlbum && (typing || sent === event.id) && <Text accessibilityLiveRegion="polite" style={styles.hint}>
        {typing ? 'Commentaire public dans l’album' : 'Commentaire publié dans l’album'}
      </Text>}
      <View style={styles.actions}>
        {features.eventAlbum && (userId ? (
          <MentionInput inline key={event.id} mentions={mentions[event.id] ?? []}
            onMentionsChange={items => setMentions(prev => ({ ...prev, [event.id]: items }))} value={draft} style={styles.input} placeholder={features.socialPeers ? "Commenter · @ami" : "Commenter dans l’album"}
            placeholderTextColor={colors.brand.surfaceMuted} accessibilityLabel="Commentaire public dans l’album"
            multiline maxLength={1000} editable={!sending} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}
            onChangeText={value => { setSent(undefined); setDrafts(prev => ({ ...prev, [event.id]: value })); }} />
        ) : (
          <Pressable accessibilityRole="button" style={styles.input} onPress={signIn}><Text style={styles.text}>Commenter dans l’album</Text></Pressable>
        ))}
        {draft.trim() ? (
          <Pressable style={styles.icon} accessibilityRole="button" accessibilityLabel="Publier dans l’album" disabled={sending} onPress={submit}>
            <Send color={sending ? white : accent} size={24} />
          </Pressable>
        ) : <>
          {features.eventAlbum && <Pressable style={styles.icon} accessibilityRole="button" accessibilityLabel="Voir les commentaires"
            onPress={() => { Keyboard.dismiss(); setComments(true); }}><MessageCircle color={white} size={22} /></Pressable>}
          <Pressable style={styles.icon} accessibilityRole="button" accessibilityLabel={liked ? 'Retirer des favoris' : 'Aimer cet événement'}
            accessibilityState={{ selected: liked }} disabled={pendingHearts.has(event.id)} onPress={() => userId ? onToggleHeart(event) : signIn()}>
            <HeartIcon color={liked ? colors.brand.error : white} fill={liked ? colors.brand.error : 'transparent'} size={25} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Partager cet événement" style={styles.icon}
            onPress={() => { Keyboard.dismiss(); setSharing(event); }}><ShareIcon color={white} size={23} /></Pressable>
        </>}
      </View>
    </StoryPager>
  );
}

const styles = StyleSheet.create({
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  fallback: { ...StyleSheet.absoluteFillObject, alignItems: 'center', paddingTop: '22%' },
  caption: { maxHeight: '80%', paddingHorizontal: 20, paddingVertical: 16, gap: 12 },
  expanded: { backgroundColor: 'rgba(0,0,0,0.72)', borderRadius: 20 },
  title: { ...typography.h3, color: white, marginBottom: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 5 },
  text: { ...typography.bodySmall, color: white, flexShrink: 1 },
  description: { ...typography.body, color: white, marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  more: { minHeight: 44, justifyContent: 'center', flexShrink: 1 },
  label: { ...typography.label, color: white, textDecorationLine: 'underline' },
  details: { flexDirection: 'row', gap: 6, alignItems: 'center', marginLeft: 'auto', paddingHorizontal: 16, minHeight: 44, backgroundColor: accent, borderRadius: 24 },
  detailsLabel: { ...typography.label, color: colors.brand.onAccent },
  actions: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 4 },
  input: { ...typography.bodySmall, color: white, minHeight: 46, maxHeight: 112, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.55)', borderRadius: 23, justifyContent: 'center' },
  hint: { ...typography.caption, color: white, marginLeft: 18, marginTop: 8 },
});
