import type { Mention } from '@/utils/comment-mentions';
import { MentionInput, MentionText } from '@/components/events/CommentMentions';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, MessageCircle } from 'lucide-react-native';
import { BackIcon, CloseIcon } from '@/components/ui/ActionIcons';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { Motion } from '@/constants/motion';
import { borderRadius, colors, spacing, typography } from '@/constants/theme';
import { useAndroidKeyboardOverlap } from '@/hooks/useAndroidKeyboardOverlap';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { formatTimeAgo } from '@/utils/relative-time';
import {
  emptyAlbumReactionCounts,
  type AlbumReactionCounts,
  type AlbumReactionType,
} from '@/utils/album-post-reactions';
import type { CommentWithAuthor } from '@/types/database';

const SHEET_OFFSCREEN = 720;

function settleCommentsSheet(
  translationY: number,
  velocityY: number,
  translateY: SharedValue<number>,
  reduceMotion: boolean,
  close: () => void,
) {
  'worklet';
  const shouldClose = translationY > 72 || velocityY > 900;
  if (!shouldClose) {
    translateY.value = reduceMotion ? 0 : withSpring(0, Motion.spring.sheet);
    return;
  }
  if (reduceMotion) {
    runOnJS(close)();
    return;
  }
  translateY.value = withTiming(SHEET_OFFSCREEN, { duration: Motion.duration.fast }, (finished) => {
    if (finished) runOnJS(close)();
  });
}

const REACTIONS: { type: AlbumReactionType; emoji: string; label: string }[] = [
  { type: 'love', emoji: '❤️', label: 'J’aime' },
  { type: 'applause', emoji: '👏', label: 'Bravo' },
  { type: 'fire', emoji: '🔥', label: 'Au top' },
];

type Props = {
  inline?: boolean;
  onReport?: (id: string) => void;
  viewerId?: string;
  onSignIn?: () => void;
  retry?: () => void;
  threadTitle?: string;
  visible: boolean;
  targetKey?: string | null;
  postAuthorName: string;
  createdAt?: string | null;
  caption?: string | null;
  imageUris: string[];
  imageIndex?: number;
  reactionCounts?: AlbumReactionCounts;
  selectedReaction?: AlbumReactionType | null;
  onSelectReaction?: (type: AlbumReactionType) => void;
  comments: CommentWithAuthor[];
  focusCommentId?: string;
  commentsOpen?: boolean;
  onCommentsOpenChange?: (open: boolean) => void;
  loading?: boolean;
  submitting?: boolean;
  onSubmit: (message: string, mentions: Mention[]) => Promise<void>;
  onClose: () => void;
};

export function AlbumPostCommentsSheet({
  visible, inline, onReport, viewerId, onSignIn, retry, threadTitle,
  targetKey,
  postAuthorName,
  createdAt,
  caption,
  imageUris,
  imageIndex = 0,
  reactionCounts = emptyAlbumReactionCounts(),
  selectedReaction = null,
  onSelectReaction,
  comments,
  focusCommentId, commentsOpen = false,
  onCommentsOpenChange,
  loading = false,
  submitting = false,
  onSubmit,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const androidKeyboardOverlap = useAndroidKeyboardOverlap();
  const [expanded, setExpanded] = useState(false);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [draft, setDraft] = useState('');
  const [index, setIndex] = useState(imageIndex);
  const translateY = useSharedValue(SHEET_OFFSCREEN);
  const scrollY = useSharedValue(0);
  const touchStartY = useSharedValue(0);
  const touchStartX = useSharedValue(0);
  const canSend = Boolean(draft.trim()) && !submitting && !loading && !retry;
  const sheetBottom = Platform.OS === 'android' ? (androidKeyboardOverlap ?? 0) : keyboardInset;
  const keyboardOpen = Platform.OS === 'android' ? androidKeyboardOverlap !== null : keyboardInset > 0;
  const uri = imageUris[index] || imageUris[0];
  const commentCount = comments.length;

  useEffect(() => {
    if (!visible) { setDraft(''); setMentions([]); }
    setIndex(imageIndex);
  }, [imageIndex, targetKey, visible]);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const frame = Keyboard.addListener('keyboardWillChangeFrame', (event) => {
      const windowHeight = Dimensions.get('window').height;
      setKeyboardInset(Math.max(0, windowHeight - event.endCoordinates.screenY));
    });
    const hide = Keyboard.addListener('keyboardWillHide', () => setKeyboardInset(0));
    return () => {
      frame.remove();
      hide.remove();
    };
  }, []);

  const closeComments = useCallback(() => {
    Keyboard.dismiss();
    onCommentsOpenChange?.(false);
  }, [onCommentsOpenChange]);

  const lowerSheet = useCallback(() => {
    Keyboard.dismiss();
    if (reduceMotion) {
      closeComments();
      return;
    }
    cancelAnimation(translateY);
    translateY.value = withTiming(SHEET_OFFSCREEN, { duration: Motion.duration.fast }, (finished) => {
      if (finished) runOnJS(closeComments)();
    });
  }, [closeComments, reduceMotion, translateY]);

  useEffect(() => {
    if (!commentsOpen) {
      translateY.value = SHEET_OFFSCREEN;
      scrollY.value = 0;
      return;
    }
    if (reduceMotion) {
      translateY.value = 0;
      return;
    }
    translateY.value = SHEET_OFFSCREEN;
    translateY.value = withTiming(0, { duration: Motion.duration.normal });
  }, [commentsOpen, reduceMotion, scrollY, translateY]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const headerPan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY(inline ? [-8, 8] : 8)
        .failOffsetX([-24, 24])
        .onStart(() => {
          cancelAnimation(translateY);
        })
        .onUpdate((event) => {
          if (reduceMotion) return;
          translateY.value = Math.max(0, event.translationY);
        })
        .onEnd((event) => {
          if (inline && event.translationY < -25) {
            runOnJS(setExpanded)(true);
            return;
          }
          settleCommentsSheet(event.translationY, event.velocityY, translateY, reduceMotion, closeComments);
        }),
    [closeComments, inline, reduceMotion, translateY],
  );

  const nativeScroll = useMemo(() => Gesture.Native(), []);

  const listPan = useMemo(
    () =>
      Gesture.Pan()
        .manualActivation(true)
        .simultaneousWithExternalGesture(nativeScroll)
        .onTouchesDown((event) => {
          touchStartY.value = event.allTouches[0]?.absoluteY ?? 0;
          touchStartX.value = event.allTouches[0]?.absoluteX ?? 0;
        })
        .onTouchesMove((event, manager) => {
          const y = event.allTouches[0]?.absoluteY ?? touchStartY.value;
          const x = event.allTouches[0]?.absoluteX ?? touchStartX.value;
          const dy = y - touchStartY.value;
          const dx = x - touchStartX.value;
          if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
            manager.fail();
            return;
          }
          if (scrollY.value <= 1 && dy > 6) {
            manager.activate();
            return;
          }
          if (Math.abs(dy) > 10) manager.fail();
        })
        .onStart(() => {
          cancelAnimation(translateY);
        })
        .onUpdate((event) => {
          if (reduceMotion) return;
          translateY.value = Math.max(0, event.translationY);
        })
        .onEnd((event) => {
          settleCommentsSheet(event.translationY, event.velocityY, translateY, reduceMotion, closeComments);
        }),
    [closeComments, nativeScroll, reduceMotion, scrollY, touchStartX, touchStartY, translateY],
  );

  const panel = commentsOpen ? (
    <Animated.View style={[
      styles.sheetWrap,
      inline && { top: expanded ? '10%' : '40%' },
      keyboardOpen && { top: '10%' },
      { bottom: sheetBottom },
      sheetStyle,
    ]}>
      <View
        style={[
          styles.sheet,
          { paddingBottom: keyboardOpen ? spacing.sm : Math.max(insets.bottom, spacing.sm) },
        ]}
      >
        <GestureDetector gesture={headerPan}>
          <Animated.View
            style={styles.grabber}
            accessibilityRole="button"
            accessibilityLabel="Rabaisser les commentaires"
            accessibilityHint="Glisser vers le bas"
          >
            <View style={styles.handle} />
            <Text style={styles.sheetTitle}>{threadTitle ?? 'Commentaires'} · {commentCount}</Text>
            {inline && <Pressable style={styles.closeInline} onPress={lowerSheet}
              accessibilityLabel="Fermer les commentaires" accessibilityRole="button">
              <CloseIcon size={21} color={colors.brand.ink} />
            </Pressable>}
          </Animated.View>
        </GestureDetector>
        <GestureDetector gesture={listPan}>
          <Animated.View style={styles.listHost}>
            <GestureDetector gesture={nativeScroll}>
              <ScrollView
                style={styles.list}
                contentContainerStyle={styles.listContent}
                keyboardShouldPersistTaps="handled"
                bounces={false}
                scrollEventThrottle={16}
                onScroll={(event) => {
                  scrollY.value = event.nativeEvent.contentOffset.y;
                }}
              >
          {loading ? (
            <ActivityIndicator color={colors.brand.secondary} style={styles.loader} />
          ) : retry ? (
            <Pressable onPress={retry} accessibilityRole="button"><Text style={styles.empty}>Chargement impossible. Réessayer</Text></Pressable>
          ) : comments.length === 0 ? (
            <Text style={styles.empty}>Aucun message pour le moment.</Text>
          ) : (
            [...comments].sort((a, b) => Number(b.id === focusCommentId) - Number(a.id === focusCommentId)).map((item) => (
              <View key={item.id} style={styles.row}>
                <UserAvatar
                  uri={item.author?.avatar_url}
                  name={item.author?.display_name || 'Membre'}
                  size={36}
                />
                <View style={styles.copy}>
                  <View style={styles.meta}>
                    <Text style={styles.name} numberOfLines={1}>
                      {item.author?.display_name || 'Membre'}
                    </Text>
                    <Text style={styles.date}>{formatTimeAgo(item.created_at)}</Text>
                  </View>
                  {item.id === focusCommentId && <Text style={styles.name}>Ta mention</Text>}
                  <Text style={styles.message}><MentionText comment={item} onNavigate={onClose} /></Text>
                  {onReport && viewerId && viewerId !== item.author_id && (
                    <Pressable accessibilityRole="button" onPress={() => onReport(item.id)} hitSlop={6}>
                      <Text style={styles.date}>Signaler</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            ))
          )}
              </ScrollView>
            </GestureDetector>
          </Animated.View>
        </GestureDetector>
        {onSignIn ? <Pressable style={styles.composer} accessibilityRole="button" onPress={onSignIn}>
          <Text style={styles.name}>Connecte-toi pour participer</Text>
        </Pressable> : <View style={styles.composer}>
          <MentionInput inline mentions={mentions} onMentionsChange={setMentions}
            style={styles.input}
            value={draft}
            onChangeText={setDraft}
            placeholder={threadTitle === 'Réponses' ? 'Écrire une réponse' : 'Écrire un commentaire'}
            placeholderTextColor={colors.brand.textSecondary}
            multiline
            editable={!loading && !submitting}
            maxLength={1000}
            accessibilityLabel={threadTitle ?? 'Commentaire de la photo'}
          />
          <Pressable
            style={[styles.send, !canSend && styles.sendDisabled]}
            disabled={!canSend}
            onPress={() => {
              const message = draft.trim();
              if (!message || !canSend) return;
              void onSubmit(draft, mentions)
                .then(() => { setDraft(''); setMentions([]); })
                .catch(() => undefined);
            }}
            accessibilityRole="button"
            accessibilityLabel="Publier le commentaire"
          >
            <Text style={styles.sendText}>{submitting ? '…' : 'Publier'}</Text>
          </Pressable>
        </View>}
      </View>
    </Animated.View>
  ) : null;

  if (inline) return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal onAccessibilityEscape={lowerSheet}>
      <Pressable style={styles.scrim} onPress={lowerSheet} accessible={false} />
      {panel}
    </View>
  );

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      statusBarTranslucent
      onRequestClose={() => {
        if (commentsOpen) lowerSheet();
        else onClose();
      }}
    >
      <GestureHandlerRootView style={styles.fill}>
        <View style={styles.stage}>
          {uri ? (
            <Pressable
              style={styles.photoPress}
              onPress={commentsOpen ? lowerSheet : undefined}
              disabled={!commentsOpen}
              accessibilityRole={commentsOpen ? 'button' : undefined}
              accessibilityLabel={commentsOpen ? 'Rabaisser les commentaires' : 'Photo'}
            >
              <Image source={{ uri }} style={styles.photo} resizeMode="contain" />
            </Pressable>
          ) : null}
          <Pressable
            style={[styles.close, { top: insets.top + spacing.sm }]}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Fermer"
          >
            <CloseIcon size={20} color={colors.brand.ink} />
          </Pressable>
          {imageUris.length > 1 ? (
            <View style={styles.navRow} pointerEvents="box-none">
              <Pressable
                style={[styles.nav, index === 0 && styles.navDisabled]}
                disabled={index === 0}
                onPress={() => setIndex((current) => Math.max(0, current - 1))}
                accessibilityRole="button"
                accessibilityLabel="Photo précédente"
              >
                <BackIcon size={22} color={colors.brand.ink} />
              </Pressable>
              <Pressable
                style={[styles.nav, index >= imageUris.length - 1 && styles.navDisabled]}
                disabled={index >= imageUris.length - 1}
                onPress={() => setIndex((current) => Math.min(imageUris.length - 1, current + 1))}
                accessibilityRole="button"
                accessibilityLabel="Photo suivante"
              >
                <ChevronRight size={22} color={colors.brand.ink} />
              </Pressable>
            </View>
          ) : null}

          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
            <Text style={styles.viewerAuthor} numberOfLines={1}>
              {postAuthorName}
            </Text>
            {createdAt ? <Text style={styles.viewerDate}>{formatTimeAgo(createdAt)}</Text> : null}
            {caption ? (
              <Text style={styles.viewerCaption} numberOfLines={3}>
                {caption}
              </Text>
            ) : null}
            <View style={styles.indicators}>
              {REACTIONS.map(({ type, emoji, label }) => {
                const count = reactionCounts[type] || 0;
                const active = selectedReaction === type;
                return (
                  <Pressable
                    key={type}
                    style={styles.indicator}
                    onPress={() => onSelectReaction?.(type)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={count > 0 ? `${label}, ${count}` : label}
                  >
                    <Text style={styles.indicatorEmoji}>{emoji}</Text>
                    {count > 0 ? <Text style={[styles.indicatorCount, active && styles.indicatorCountActive]}>{count}</Text> : null}
                  </Pressable>
                );
              })}
              <Pressable
                style={styles.indicator}
                onPress={() => onCommentsOpenChange?.(true)}
                accessibilityRole="button"
                accessibilityLabel={
                  commentCount > 0 ? `Voir les ${commentCount} commentaires` : 'Commenter la photo'
                }
              >
                <MessageCircle size={22} color={colors.brand.surface} />
                {commentCount > 0 ? <Text style={styles.indicatorCount}>{commentCount}</Text> : null}
              </Pressable>
            </View>
          </View>
        </View>

        {panel}
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: colors.brand.ink,
  },
  stage: {
    flex: 1,
    backgroundColor: colors.brand.ink,
  },
  photoPress: {
    flex: 1,
  },
  photo: {
    flex: 1,
    width: '100%',
  },
  close: {
    position: 'absolute',
    left: spacing.md,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.surface,
  },
  navRow: {
    position: 'absolute',
    top: '46%',
    left: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  nav: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.surface,
  },
  navDisabled: {
    opacity: 0.35,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: 4,
  },
  viewerAuthor: {
    ...typography.body,
    color: colors.brand.surface,
    fontWeight: '800',
  },
  viewerDate: {
    ...typography.caption,
    color: 'rgba(244, 251, 246, 0.72)',
  },
  viewerCaption: {
    ...typography.bodySmall,
    color: colors.brand.surface,
    lineHeight: 20,
  },
  indicators: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  indicator: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  indicatorEmoji: {
    fontSize: 22,
  },
  indicatorCount: {
    ...typography.bodySmall,
    color: colors.brand.surface,
    fontWeight: '700',
  },
  indicatorCountActive: {
    color: colors.brand.secondary,
  },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.28)' },
  closeInline: { position: 'absolute', right: 12, top: 10, height: 44, width: 44, alignItems: 'center', justifyContent: 'center' },
  sheetWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '32%',
  },
  sheet: {
    flex: 1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.brand.surface,
  },
  grabber: {
    paddingTop: spacing.sm,
    minHeight: 64,
  },
  listHost: {
    flex: 1,
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 4,
    borderRadius: borderRadius.full,
    backgroundColor: colors.brand.line,
  },
  sheetTitle: {
    ...typography.h4,
    color: colors.brand.text,
    textAlign: 'center',
    paddingVertical: spacing.sm,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  loader: {
    marginTop: spacing.xl,
  },
  empty: {
    ...typography.body,
    color: colors.brand.textSecondary,
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  meta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  name: {
    ...typography.bodySmall,
    color: colors.brand.text,
    fontWeight: '800',
    flexShrink: 1,
  },
  date: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  message: {
    ...typography.body,
    color: colors.brand.text,
    lineHeight: 22,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.brand.line,
  },
  input: {
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.brand.page,
    ...typography.body,
    color: colors.brand.text,
  },
  send: {
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: {
    opacity: 0.4,
  },
  sendText: {
    ...typography.bodySmall,
    color: colors.brand.ink,
    fontWeight: '800',
  },
});
