import type { Mention } from '@/utils/comment-mentions';
import { MentionInput } from '@/components/events/CommentMentions';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Animated, FlatList, Keyboard, KeyboardAvoidingView, Modal, Platform,
  Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Reanimated, {
  cancelAnimation, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { Motion } from '@/constants/motion';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Heart, MapPin, Send, Share2, X } from 'lucide-react-native';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { EventShareOverlay } from '@/components/events/EventShareSheet';
import { features } from '@/config/features';
import { colors, typography } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { CommentsService } from '@/services/comments.service';
import { EventsService } from '@/services/events.service';
import type { EventWithCreator } from '@/types/database';
import { getEventImageUrls, getEventLocationLabel } from '@/utils/event-card-display';
import { formatEventCardRangeLine } from '@/utils/event-card-meta';
import { isHomeEventEligible } from '@/utils/home-feed';

export type PublicationSelection = { events: EventWithCreator[]; index: number; userId?: string };
type Props = {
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
      <CalendarDays size={68} color={white} strokeWidth={1.3} />
    </LinearGradient>
  );
}

function StoryCaption({ event, onOpen }: {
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
        <View style={styles.meta}><CalendarDays size={16} color={white} /><Text style={styles.text}>{formatEventCardRangeLine(event)}</Text></View>
        {!!location && <View style={styles.meta}><MapPin size={16} color={white} /><Text numberOfLines={2} style={styles.text}>{location}</Text></View>}
        {!!description && <Text style={styles.description} numberOfLines={expanded ? undefined : 2}>{description}</Text>}
      </ScrollView>
      <View style={styles.row}>
        {!!description && <Pressable accessibilityRole="button" accessibilityState={{ expanded }} style={styles.more}
          onPress={() => setExpanded(!expanded)}>
          <Text style={styles.label}>{expanded ? 'Réduire' : 'Description'}</Text>
        </Pressable>}
        <Pressable style={styles.details} accessibilityRole="button" onPress={onOpen}>
          <Text style={styles.detailsLabel}>Voir la fiche</Text><ArrowUpRight size={17} color={colors.brand.onAccent} />
        </Pressable>
      </View>
    </View>
  );
}

// Keep the selected order stable while the home feed refreshes in the background.
export function PublicationViewer({ selection, isHearted, pendingHearts, onToggleHeart, onOpen, onClose }: Props) {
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
  const [moving, setMoving] = useState(false);
  const [height, setHeight] = useState(0);
  const router = useRouter();
  const focused = useIsFocused();
  const safe = useSafeAreaInsets();
  const reduced = useReduceMotion();
  const { width, height: screenHeight } = useWindowDimensions();
  const dragY = useSharedValue(0);
  const closing = useSharedValue(false);
  const viewerStyle = useAnimatedStyle(() => ({ transform: [{ translateY: dragY.value }] }));
  const pager = useMemo(() => Gesture.Native(), []);
  const canDismiss = !sharing && !typing && !sending && !moving;
  // Give the vertical gesture first refusal over the pager. Each mounted page
  // needs its own recognizer, while the translation belongs to the whole viewer.
  const createDismiss = () => Gesture.Pan()
    .enabled(canDismiss)
    .maxPointers(1)
    .activeOffsetY(10)
    .failOffsetY(-10)
    .failOffsetX([-14, 14])
    .blocksExternalGesture(pager)
    .onStart(() => {
      if (!closing.value) cancelAnimation(dragY);
    })
    .onUpdate(({ translationY }) => {
      if (!reduced && !closing.value) dragY.value = Math.max(0, translationY);
    })
    .onEnd(({ translationY, velocityY }, success) => {
      if (!success || closing.value) return;
      const farEnough = translationY >= Math.min(110, screenHeight * 0.14);
      const flick = translationY >= 36 && velocityY >= 750;
      if (!farEnough && !flick) return;
      closing.value = true;
      if (reduced) {
        runOnJS(onClose)();
        return;
      }
      dragY.value = withTiming(screenHeight, { duration: 180 }, finished => {
        if (finished) runOnJS(onClose)();
      });
    })
    .onFinalize(() => {
      if (!closing.value && dragY.value > 0) dragY.value = withSpring(0, Motion.spring.inertial);
    });
  const list = useRef<FlatList<EventWithCreator>>(null);
  const offset = useRef(new Animated.Value(selection.index * width)).current;
  // Some drags settle without a momentum-end event. Bind actions to the visible page.
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 95 }).current;
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: { index: number | null }[] }) => {
    const visible = viewableItems[0]?.index;
    setMoving(visible == null);
    if (visible != null) setIndex(visible);
  }).current;
  const card = events[index];
  const event = details[card.id] ?? card;
  const draft = drafts[event.id] ?? '';
  const liked = isHearted(event.id);

  useEffect(() => {
    if (!focused) onClose();
  }, [focused, onClose]);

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
    if (!userId || !message || sendingRef.current || moving) return;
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

  const go = (next: number) => {
    if (moving || next < 0 || next >= events.length) return;
    Keyboard.dismiss();
    list.current?.scrollToIndex({ index: next, animated: !reduced });
    setMoving(true);
  };
  return (
    <Modal visible transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={sharing ? () => setSharing(null) : onClose}>
      <GestureHandlerRootView style={styles.root}>
        <Reanimated.View style={[styles.root, viewerStyle]}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[styles.screen, { paddingTop: safe.top, paddingBottom: safe.bottom }]} onAccessibilityEscape={onClose}>
            <GestureDetector gesture={createDismiss()}>
              <View collapsable={false}>
                <View style={styles.track}>
                  {events.map((item, i) => <View key={item.id} style={[styles.segment, i <= index && styles.seen, i === index && styles.current]} />)}
                </View>
                <View style={styles.header}>
                  <Text accessibilityRole="header" style={styles.heading}>Nouveautés</Text>
                  {events.length > 1 && <>
                    <Pressable style={styles.icon} accessibilityRole="button" accessibilityLabel="Publication précédente"
                      disabled={!index} onPress={() => go(index - 1)}><ChevronLeft size={21} color={index ? white : colors.brand.textSecondary} /></Pressable>
                    <Text style={styles.text}>{index + 1} / {events.length}</Text>
                    <Pressable style={styles.icon} accessibilityRole="button" accessibilityLabel="Publication suivante"
                      disabled={index === events.length - 1} onPress={() => go(index + 1)}><ChevronRight size={21} color={index < events.length - 1 ? white : colors.brand.textSecondary} /></Pressable>
                  </>}
                  <Pressable style={styles.icon} accessibilityRole="button" accessibilityLabel="Fermer les nouveautés" onPress={onClose}><X color={white} size={25} /></Pressable>
                </View>
              </View>
            </GestureDetector>
            <View style={styles.viewport} onLayout={e => setHeight(e.nativeEvent.layout.height)}>
              <GestureDetector gesture={pager} touchAction="pan-x">
                <Animated.FlatList directionalLockEnabled
                  ref={list} key={width} horizontal pagingEnabled data={events} initialScrollIndex={index}
                  initialNumToRender={2} windowSize={3} maxToRenderPerBatch={2} removeClippedSubviews={false}
                  showsHorizontalScrollIndicator={false} keyExtractor={item => item.id}
                  getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
                  keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled"
                  onScrollBeginDrag={Keyboard.dismiss}
                  viewabilityConfig={viewabilityConfig}
                  onViewableItemsChanged={onViewableItemsChanged}
                  onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: offset } } }], { useNativeDriver: true })}
                  scrollEventThrottle={16}
                  renderItem={({ item, index: i }) => {
                    const inputRange = [(i - 1) * width, i * width, (i + 1) * width];
                    const rotateY = offset.interpolate({ inputRange, outputRange: ['58deg', '0deg', '-58deg'], extrapolate: 'clamp' });
                    const translateX = offset.interpolate({ inputRange, outputRange: [-width / 2, 0, width / 2], extrapolate: 'clamp' });
                    const page = details[item.id] ?? item;
                    return (
                      <Animated.View style={[styles.page, { width, height: height || undefined }, !reduced && { transform: [
                        { perspective: width * 2.5 }, { translateX }, { rotateY }, { translateX: Animated.multiply(translateX, -1) },
                      ] }]}>
                        <GestureDetector gesture={createDismiss()} touchAction="pan-x">
                          <View collapsable={false} style={StyleSheet.absoluteFill}>
                            <StoryImage event={page} />
                            <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill}
                              colors={['transparent', 'rgba(0,0,0,0.42)', 'rgba(0,0,0,0.92)']} locations={[0.2, 0.57, 1]} />
                          </View>
                        </GestureDetector>
                        {!typing && <StoryCaption event={page} onOpen={() => { onClose(); onOpen(page); }} />}
                      </Animated.View>
                    );
                  }}
                />
              </GestureDetector>
            </View>
            {features.eventAlbum && (typing || sent === event.id) && <Text accessibilityLiveRegion="polite" style={styles.hint}>
              {typing ? 'Commentaire public dans l’album' : 'Commentaire publié dans l’album'}
            </Text>}
            <View style={styles.actions} pointerEvents={moving ? 'none' : 'auto'}>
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
                <Pressable style={styles.icon} accessibilityRole="button" accessibilityLabel={liked ? 'Retirer des favoris' : 'Aimer cet événement'}
                  accessibilityState={{ selected: liked }} disabled={pendingHearts.has(event.id)} onPress={() => userId ? onToggleHeart(event) : signIn()}>
                  <Heart color={liked ? colors.brand.error : white} fill={liked ? colors.brand.error : 'transparent'} size={25} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Partager cet événement" style={styles.icon}
                  onPress={() => { Keyboard.dismiss(); setSharing(event); }}><Share2 color={white} size={23} /></Pressable>
              </>}
            </View>
            {sharing && <EventShareOverlay event={sharing} presentation="overlay" onClose={() => setSharing(null)} />}
          </KeyboardAvoidingView>
        </Reanimated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.brand.ink },
  track: { flexDirection: 'row', gap: 4, paddingHorizontal: 14, paddingTop: 8 },
  segment: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.28)' },
  seen: { backgroundColor: white },
  current: { backgroundColor: accent },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 6, minHeight: 52 },
  heading: { ...typography.h6, color: white, flex: 1 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  viewport: { flex: 1, overflow: 'hidden' },
  page: { justifyContent: 'flex-end', overflow: 'hidden', borderRadius: 22 },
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
