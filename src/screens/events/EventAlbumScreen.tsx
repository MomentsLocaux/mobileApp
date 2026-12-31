import { AnalyticsService } from '@/services/analytics.service';
import type { Mention } from '@/utils/comment-mentions';
import { MentionText } from '@/components/events/CommentMentions';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Motion } from '@/constants/motion';
import { useAndroidKeyboardOverlap } from '@/hooks/useAndroidKeyboardOverlap';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { screenHeaderStyles } from '@/components/ui/ScreenHeader';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MessageCircle, RefreshCw, Star, Users } from 'lucide-react-native';
import { AppBackground, Card, ScreenHeader, UserAvatar } from '@/components/ui';
import { EventAlbumHero } from '@/components/events/album/EventAlbumHero';
import {
  EventAlbumTabBar,
  type EventAlbumTab,
} from '@/components/events/album/EventAlbumTabBar';
import {
  AlbumContributorStrip,
  AlbumSourceFilters,
  type AlbumContributor,
  type AlbumSourceFilter,
} from '@/components/events/album/AlbumSourceFilters';
import {
  AlbumPostCard,
  type AlbumPostViewModel,
} from '@/components/events/album/AlbumPostCard';
import { AlbumContributionPrompt } from '@/components/events/album/AlbumContributionPrompt';
import { AlbumPostCommentsSheet } from '@/components/events/album/AlbumPostCommentsSheet';
import { AlbumDiscussionComposer } from '@/components/events/album/AlbumDiscussionComposer';
import { EventPhotoContributionModal } from '@/components/events/EventPhotoContributionModal';
import { GuestGateModal } from '@/components/auth/GuestGateModal';
import { AlbumCommentsService } from '@/services/album-comments.service';
import { AlbumReactionsService } from '@/services/album-reactions.service';
import { EventsService } from '@/services/events.service';
import {
  EventMediaSubmissionsService,
  type EventMediaSubmissionWithAuthor,
} from '@/services/event-media-submissions.service';
import { CommunityService, type EventLikerProfile } from '@/services/community.service';
import { useComments } from '@/hooks/useComments';
import { useAuth } from '@/hooks';
import { supabase } from '@/lib/supabase/client';
import { features } from '@/config/features';
import { getCommunityPhotoEligibility } from '@/utils/community-photo-eligibility';
import { isEventOrganizerOwner } from '@/utils/event-organizer';
import {
  getEventAlbumLifecycleConfig,
  resolveEventAlbumLifecycle,
} from '@/utils/event-album-lifecycle';
import {
  createAlbumPostReactionState,
  emptyAlbumReactionCounts,
  toggleAlbumPostReaction,
  type AlbumPostReactionState,
  type AlbumReactionType,
} from '@/utils/album-post-reactions';
import { imageIdentity, uniqueImageUrls } from '@/utils/event-card-display';
import { formatTimeAgo } from '@/utils/relative-time';
import { borderRadius, colors, spacing, typography } from '@/constants/theme';
import type { CommentWithAuthor, EventWithCreator } from '@/types/database';

type ListItem =
  | { kind: 'tabs' }
  | { kind: 'photo-controls' }
  | { kind: 'post'; post: AlbumPostViewModel }
  | { kind: 'prompt' }
  | { kind: 'info' }
  | { kind: 'composer' }
  | { kind: 'comment'; comment: CommentWithAuthor }
  | { kind: 'people' }
  | { kind: 'empty'; message: string };

const AnimatedFlatList = Animated.createAnimatedComponent(FlatList<ListItem>);

function errorDetail(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }
  return fallback;
}

export default function EventAlbumScreen() {
  const { id, postId, commentId, fromDetail } = useLocalSearchParams<{
    id: string;
    postId?: string;
    commentId?: string;
    fromDetail?: string;
  }>();
  const focusedPostId = Array.isArray(postId) ? postId[0] : postId;
  const router = useRouter();
  const { profile, session } = useAuth();
  const { comments, loading: commentsLoading, reload: reloadComments, addComment } = useComments(id || '');
  const [event, setEvent] = useState<EventWithCreator | null>(null);
  const [submissions, setSubmissions] = useState<EventMediaSubmissionWithAuthor[]>([]);
  const [likers, setLikers] = useState<EventLikerProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<EventAlbumTab>(commentId && !focusedPostId ? 'comments' : 'photos');
  const [sourceFilter, setSourceFilter] = useState<AlbumSourceFilter>('all');
  const [contributorId, setContributorId] = useState<string | null>(null);
  const [contributionOpen, setContributionOpen] = useState(false);
  const [guestGate, setGuestGate] = useState<string | null>(null);
  const [discussionMentions, setDiscussionMentions] = useState<Mention[]>([]);
  const [memory, setMemory] = useState(false);
  const [discussionDraft, setDiscussionDraft] = useState('');
  const [discussionRating, setDiscussionRating] = useState<number | null>(null);
  const [submittingDiscussion, setSubmittingDiscussion] = useState(false);
  const [hasCheckedIn, setHasCheckedIn] = useState(false);
  const [reactionByPost, setReactionByPost] = useState<Record<string, AlbumPostReactionState>>({});
  const [commentsPost, setCommentsPost] = useState<AlbumPostViewModel | null>(null);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [commentsSheetOpen, setCommentsSheetOpen] = useState(false);
  const [postThread, setPostThread] = useState<CommentWithAuthor[]>([]);
  const [postThreadLoading, setPostThreadLoading] = useState(false);
  const [postThreadSubmitting, setPostThreadSubmitting] = useState(false);
  const [activeAlbumPostId, setActiveAlbumPostId] = useState<string | null>(null);
  const [commentCountByPost, setCommentCountByPost] = useState<Record<string, number>>({});
  const listRef = useRef<FlatList<ListItem>>(null);
  const reduceMotion = useReduceMotion();
  const androidOverlap = useAndroidKeyboardOverlap();
  const composerFocused = useRef(false);
  const reactionQueue = useRef<Promise<void>>(Promise.resolve());
  const reactionStateRef = useRef<Record<string, AlbumPostReactionState>>({});
  const focusedPostRef = useRef(false);
  const offsets = useRef<Record<EventAlbumTab, number>>({
    info: 0,
    photos: 0,
    comments: 0,
    people: 0,
  });
  const activeTabRef = useRef<EventAlbumTab>(tab);

  const lifecycle = useMemo(() => resolveEventAlbumLifecycle(event), [event]);
  const lifecycleConfig = useMemo(
    () => getEventAlbumLifecycleConfig(lifecycle),
    [lifecycle],
  );
  const isOwner = isEventOrganizerOwner(profile?.id, event);
  const isAdmin = profile?.role === 'admin' || profile?.role === 'moderateur';
  const photoEligibility = getCommunityPhotoEligibility({
    authenticated: !!session,
    checkinEnabled: features.checkin,
    isOwner,
    isAdmin,
    hasCheckedIn,
  });

  const viewedId = useRef('');
  const loadGeneration = useRef(0);
  const loadData = useCallback(async (refresh = false) => {
    if (!id) return;
    const generation = ++loadGeneration.current;
    if (refresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [nextEvent, nextSubmissions, nextLikers] = await Promise.all([
        EventsService.getEventById(id),
        EventMediaSubmissionsService.listApprovedWithAuthors(id),
        CommunityService.listEventLikers(id, { limit: 100 }),
      ]);
      if (generation !== loadGeneration.current) return;
      if (nextEvent && viewedId.current !== id) {
        viewedId.current = id;
        AnalyticsService.track('album_opened');
      }
      setEvent(nextEvent);
      setSubmissions(nextSubmissions);
      setLikers(nextLikers);
      try {
        const reactions = await AlbumReactionsService.loadForEvent(id, profile?.id ?? null);
        if (generation !== loadGeneration.current) return;
        reactionStateRef.current = reactions;
        setReactionByPost(reactions);
      } catch {
        // The album stays readable if the reaction tables are unavailable.
      }
      if (features.checkin && profile?.id) {
        const { count } = await supabase
          .from('event_checkins')
          .select('id', { head: true, count: 'exact' })
          .eq('event_id', id)
          .eq('user_id', profile.id);
        setHasCheckedIn((count || 0) > 0);
      } else {
        setHasCheckedIn(false);
      }
    } catch {
      if (generation === loadGeneration.current) {
        setEvent(null);
        setSubmissions([]);
        setLikers([]);
      }
    } finally {
      if (generation === loadGeneration.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [id, profile?.id]);

  const invalidateLoad = useCallback(() => { loadGeneration.current++; }, []);
  useEffect(() => {
    void loadData();
    return invalidateLoad;
  }, [loadData, invalidateLoad]);

  const [failedCoverUris, setFailedCoverUris] = useState<string[]>([]);
  const markCoverFailed = useCallback((uri: string) => {
    setFailedCoverUris((current) => (current.includes(uri) ? current : [...current, uri]));
  }, []);
  useEffect(() => {
    setFailedCoverUris([]);
  }, [event?.id]);

  const officialUrls = useMemo(() => {
    if (!event) return [];
    const communityKeys = new Set(submissions.map((submission) => imageIdentity(submission.url)));
    return uniqueImageUrls([
      event.cover_url,
      ...event.media.map((media) => media.url),
    ]).filter((url) => !communityKeys.has(imageIdentity(url)) && !failedCoverUris.includes(url));
  }, [event, failedCoverUris, submissions]);

  const officialPost = useMemo<AlbumPostViewModel | null>(() => {
    if (!event || officialUrls.length === 0) return null;
    const postId = `official:${event.id}`;
    const reaction = reactionByPost[postId];
    return {
      id: postId,
      source: 'official_import',
      authorId: event.creator_id,
      authorName: event.creator?.display_name || 'Organisateur',
      authorAvatarUrl: event.creator?.avatar_url || null,
      createdAt: null,
      caption: null,
      media: officialUrls.map((uri, index) => ({ id: `official:${event.id}:${index}`, uri })),
      commentCount: commentCountByPost[postId],
      reactionCounts: reaction?.counts || emptyAlbumReactionCounts(),
      viewerReaction: reaction?.selected || null,
    };
  }, [commentCountByPost, event, officialUrls, reactionByPost]);

  const communityPosts = useMemo<AlbumPostViewModel[]>(
    () =>
      submissions.map((submission) => {
        const postId = `submission:${submission.id}`;
        const reaction = reactionByPost[postId];
        return {
          id: postId,
          source: 'community' as const,
          authorId: submission.author_id,
          authorName: submission.author?.display_name || 'Membre',
          authorAvatarUrl: submission.author?.avatar_url || null,
          createdAt: submission.created_at,
          caption: null,
          media: [{ id: submission.id, uri: submission.url }],
          commentCount: commentCountByPost[postId],
          reactionCounts: reaction?.counts || emptyAlbumReactionCounts(),
          viewerReaction: reaction?.selected || null,
        };
      }),
    [commentCountByPost, reactionByPost, submissions],
  );

  const allPosts = useMemo(
    () => [officialPost, ...communityPosts].filter(Boolean) as AlbumPostViewModel[],
    [communityPosts, officialPost],
  );
  const filteredPosts = useMemo(
    () =>
      allPosts.filter((post) => {
        if (sourceFilter === 'organizer' && post.source === 'community') return false;
        if (sourceFilter === 'community' && post.source !== 'community') return false;
        return !contributorId || post.authorId === contributorId;
      }),
    [allPosts, contributorId, sourceFilter],
  );
  const contributors = useMemo<AlbumContributor[]>(() => {
    const map = new Map<string, AlbumContributor>();
    allPosts.forEach((post) => {
      if (!post.authorId) return;
      map.set(post.authorId, {
        id: post.authorId,
        name: post.authorName,
        avatarUrl: post.authorAvatarUrl,
      });
    });
    return [...map.values()];
  }, [allPosts]);
  const counts = useMemo(
    () => ({
      all: allPosts.length,
      organizer: allPosts.filter((post) => post.source !== 'community').length,
      community: communityPosts.length,
    }),
    [allPosts, communityPosts.length],
  );
  const peopleCount = useMemo(() => {
    const ids = new Set<string>();
    contributors.forEach((person) => ids.add(person.id));
    likers.forEach((person) => ids.add(person.id));
    return ids.size;
  }, [contributors, likers]);
  const discussionComments = useMemo(
    () =>
      comments.filter(
        (comment) =>
          !comment.parent_comment_id && comment.rating == null && !comment.album_post_id,
      ),
    [comments],
  );
  const reviewComments = useMemo(
    () =>
      comments.filter(
        (comment) =>
          !comment.parent_comment_id && comment.rating != null && !comment.album_post_id,
      ),
    [comments],
  );

  const items = useMemo<ListItem[]>(() => {
    const next: ListItem[] = [{ kind: 'tabs' }];
    if (tab === 'photos') {
      next.push({ kind: 'photo-controls' });
      next.push(...filteredPosts.map((post) => ({ kind: 'post' as const, post })));
      if (filteredPosts.length === 0) {
        next.push({ kind: 'empty', message: allPosts.length ? 'Aucune publication pour ce filtre.' : 'Aucune photo publiée pour le moment.' });
      }
      next.push({ kind: 'prompt' });
      return next;
    }
    if (tab === 'info') return [...next, { kind: 'info' }];
    if (tab === 'comments') {
      const visibleComments = lifecycleConfig.ratingsEnabled
        ? [...discussionComments, ...reviewComments]
        : discussionComments;
      const target = visibleComments.find(c => c.id === commentId);
      if (target) next.push({ kind: 'comment', comment: target });
      next.push({ kind: 'composer' });
      if (!target && visibleComments.length === 0) {
        next.push({ kind: 'empty', message: 'Aucune discussion pour le moment.' });
      } else {
        next.push(...visibleComments.filter(c => c !== target).map((comment) => ({ kind: 'comment' as const, comment })));
      }
      return next;
    }
    return [...next, { kind: 'people' }];
  }, [
    allPosts, discussionComments, commentId,
    filteredPosts,
    lifecycleConfig.ratingsEnabled,
    reviewComments,
    tab,
  ]);

  useEffect(() => {
    if (!focusedPostId || focusedPostRef.current || loading) return;
    const index = items.findIndex((item) => item.kind === 'post' && item.post.id === focusedPostId);
    if (index < 0) return;
    focusedPostRef.current = true;
    requestAnimationFrame(() => {
      listRef.current?.scrollToIndex({ index, viewPosition: 0.15, animated: true });
    });
  }, [focusedPostId, items, loading]);

  // The keyboard, mention suggestions and rating controls can all resize the
  // available area after focus. Align the bottom of the card, including Publish.
  const composerIndex = items.findIndex(item => item.kind === 'composer');
  const revealComposer = useCallback(() => {
    if (!composerFocused.current || composerIndex < 0 || activeTabRef.current !== 'comments') return;
    listRef.current?.scrollToIndex({
      index: composerIndex,
      viewPosition: 1,
      viewOffset: -spacing.sm,
      animated: !reduceMotion,
    });
  }, [composerIndex, reduceMotion]);

  const handleTabChange = useCallback((nextTab: EventAlbumTab) => {
    if (nextTab !== 'comments') composerFocused.current = false;
    activeTabRef.current = nextTab;
    setTab(nextTab);
    requestAnimationFrame(() => {
      listRef.current?.scrollToOffset({ offset: offsets.current[nextTab], animated: false });
    });
  }, []);

  const handleContribute = useCallback(() => {
    if (!session || !profile?.id) {
      setGuestGate('Partager un moment');
      return;
    }
    if (!photoEligibility.allowed) return;
    setContributionOpen(true);
  }, [photoEligibility.allowed, profile?.id, session]);

  const handleSelectReaction = useCallback(
    (post: AlbumPostViewModel, type: AlbumReactionType) => {
      if (!session || !profile?.id || !id) {
        setGuestGate('Réagir à une publication');
        return;
      }
      const baseline =
        reactionStateRef.current[post.id] ||
        createAlbumPostReactionState(post.reactionCounts, post.viewerReaction || null);
      const next = toggleAlbumPostReaction(baseline, type);
      reactionStateRef.current = { ...reactionStateRef.current, [post.id]: next };
      setReactionByPost(reactionStateRef.current);
      const submissionId = post.source === 'community' ? post.media[0]?.id ?? null : null;
      reactionQueue.current = reactionQueue.current.then(async () => {
        try {
          if (post.source === 'community' && !submissionId) {
            throw new Error('Publication introuvable');
          }
          const albumPostId = await AlbumCommentsService.ensureTarget(id, submissionId);
          const saved = await AlbumReactionsService.set(albumPostId, next.selected);
          reactionStateRef.current = { ...reactionStateRef.current, [post.id]: saved };
          setReactionByPost(reactionStateRef.current);
        } catch {
          reactionStateRef.current = { ...reactionStateRef.current, [post.id]: baseline };
          setReactionByPost(reactionStateRef.current);
          Alert.alert('Réaction', 'Ta réaction n’a pas pu être enregistrée.');
        }
      });
    },
    [id, profile?.id, session],
  );

  const openPostComments = useCallback(
    async (post: AlbumPostViewModel) => {
      if (!session || !profile?.id || !id) {
        setGuestGate('Commenter une photo');
        return;
      }
      setCommentsPost(post);
      setPostThread([]);
      setActiveAlbumPostId(null);
      setPostThreadLoading(true);
      try {
        const submissionId = post.source === 'community' ? post.media[0]?.id ?? null : null;
        const albumPostId = await AlbumCommentsService.ensureTarget(id, submissionId);
        const rows = await AlbumCommentsService.list(albumPostId);
        setActiveAlbumPostId(albumPostId);
        setPostThread(rows);
        setCommentCountByPost((prev) => ({ ...prev, [post.id]: rows.length }));
      } catch (error) {
        Alert.alert('Commentaires', errorDetail(error, 'Impossible d’ouvrir les commentaires.'));
      } finally {
        setPostThreadLoading(false);
      }
    },
    [id, profile?.id, session],
  );

  const openedMention = useRef<string | null>(null);
  useEffect(() => {
    if (!focusedPostId || !commentId || loading || !session || !profile?.id || openedMention.current === commentId) return;
    const post = allPosts.find(item => item.id === focusedPostId);
    if (!post) return;
    openedMention.current = commentId;
    setCommentsSheetOpen(true);
    void openPostComments(post);
  }, [allPosts, commentId, focusedPostId, loading, openPostComments, profile?.id, session]);

  const submitPostComment = useCallback(
    async (message: string, mentions: Mention[]) => {
      if (!session || !profile?.id || !id) {
        setGuestGate('Commenter une photo');
        throw new Error('Connexion requise');
      }
      if (!commentsPost) {
        throw new Error('Les commentaires de cette photo ne sont pas encore prêts.');
      }
      setPostThreadSubmitting(true);
      try {
        const submissionId = commentsPost.source === 'community' ? commentsPost.media[0]?.id ?? null : null;
        const albumPostId =
          activeAlbumPostId ?? (await AlbumCommentsService.ensureTarget(id, submissionId));
        if (!activeAlbumPostId) setActiveAlbumPostId(albumPostId);
        await AlbumCommentsService.create(id, albumPostId, profile.id, message, mentions);
        const rows = await AlbumCommentsService.list(albumPostId);
        setPostThread(rows);
        setCommentCountByPost((prev) => ({ ...prev, [commentsPost.id]: rows.length }));
        void reloadComments();
      } catch (error) {
        Alert.alert('Commentaire', errorDetail(error, 'Impossible de publier ce commentaire.'));
        throw error;
      } finally {
        setPostThreadSubmitting(false);
      }
    },
    [activeAlbumPostId, commentsPost, id, profile?.id, reloadComments, session],
  );

  const memoryEligible = lifecycle === 'ongoing' || lifecycle === 'completed';
  const [memoryAvailable, setMemoryAvailable] = useState(false);
  const firstComment = comments[0];
  // Empty albums cannot tell us whether the server already supports testimonials.
  useEffect(() => {
    if (tab !== 'comments' || !session || !memoryEligible || firstComment || commentsLoading || memoryAvailable) return;
    let active = true;
    void AlbumCommentsService.supportsMemories().then((supported) => {
      if (active) setMemoryAvailable(supported);
    }).catch(() => { /* Keep ordinary comments available during rollout. */ });
    return () => { active = false; };
  }, [tab, session, memoryEligible, firstComment, commentsLoading, memoryAvailable]);
  const canShareMemory = memoryEligible && (firstComment ? 'is_memory' in firstComment : memoryAvailable);
  const handleSubmitDiscussion = useCallback(async () => {
    const message = discussionDraft.trim();
    if (!message || submittingDiscussion) return;
    if (!session || !profile?.id) {
      setGuestGate('Écrire un commentaire');
      return;
    }
    setSubmittingDiscussion(true);
    try {
      const rating = lifecycleConfig.ratingsEnabled && !isOwner ? discussionRating : null;
      await addComment(discussionDraft, rating, null, discussionMentions, canShareMemory && memory && !rating);
      setMemory(false);
      setDiscussionMentions([]);
      setDiscussionDraft('');
      setDiscussionRating(null);
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Impossible de publier ce commentaire.';
      Alert.alert('Commentaire', detail);
    } finally {
      setSubmittingDiscussion(false);
    }
  }, [
    addComment,
    discussionDraft, discussionMentions, memory, canShareMemory,
    discussionRating,
    isOwner,
    lifecycleConfig.ratingsEnabled,
    profile?.id,
    session,
    submittingDiscussion,
  ]);

  const closeAlbum = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/notifications' as never);
  }, [router]);
  const showEventDetails = () => {
    // Both /map-event/[id] and /events/[id] can present this album.
    if (fromDetail === '1' && router.canGoBack()) {
      closeAlbum();
      return;
    }
    // A mention or a home card can open the album without a detail screen underneath.
    router.replace(`/events/${id}` as never);
  };
  const scrollY = useSharedValue(0);
  const headerHeight = useSharedValue(0);
  const dragY = useSharedValue(0);
  const nativeScroll = useMemo(() => Gesture.Native(), []);
  const canDismiss = !commentsPost && !contributionOpen && !guestGate;
  const dismiss = useMemo(
    () => Gesture.Pan()
      .enabled(canDismiss)
      .simultaneousWithExternalGesture(nativeScroll)
      .activeOffsetY(12)
      .failOffsetY(-8)
      .failOffsetX([-18, 18])
      .maxPointers(1)
      .onTouchesDown((touches, manager) => {
        // A drag returning to the top must never dismiss the album in the same stroke.
        const y = touches.allTouches[0]?.y ?? Infinity;
        if (y > headerHeight.value && scrollY.value > 1) manager.fail();
      })
      .onUpdate(({ translationY }) => {
        if (!reduceMotion) dragY.value = Math.max(0, translationY);
      })
      .onFinalize(({ translationY, translationX, velocityY }, success) => {
        const vertical = translationY > Math.abs(translationX);
        const flick = translationY >= 36 && velocityY >= 750;
        if (success && vertical && (translationY >= 100 || flick)) {
          runOnJS(closeAlbum)();
        } else if (dragY.value > 0) {
          dragY.value = withSpring(0, Motion.spring.sheet);
        }
      }),
    [canDismiss, closeAlbum, dragY, headerHeight, nativeScroll, reduceMotion, scrollY],
  );
  const dragStyle = useAnimatedStyle(() => ({ transform: [{ translateY: dragY.value }] }));

  const renderAlbum = (content: React.ReactNode) => (
    <GestureDetector gesture={dismiss}>
      <Animated.View style={[styles.container, dragStyle]}>
        <AppBackground />
        <View onLayout={({ nativeEvent }) => { headerHeight.value = nativeEvent.layout.height; }}>
          <ScreenHeader
            title="L’album du moment"
            onBack={closeAlbum}
            right={event ? (
              <Pressable
                style={screenHeaderStyles.iconButton}
                accessibilityRole="button"
                accessibilityLabel="Actualiser l’album"
                disabled={refreshing || commentsLoading}
                onPress={() => { void Promise.all([loadData(true), reloadComments()]); }}
              >
                {refreshing || commentsLoading
                  ? <ActivityIndicator color={colors.brand.secondary} />
                  : <RefreshCw size={20} color={colors.brand.text} />}
              </Pressable>
            ) : undefined}
          />
        </View>
        {event && !loading && focusedPostId && !allPosts.some(post => post.id === focusedPostId) ? (
          <Text style={styles.emptyText}>Cette publication n’est plus disponible. Voici l’album.</Text>
        ) : null}
        {content}
      </Animated.View>
    </GestureDetector>
  );

  if (!event) {
    return renderAlbum(
      <View style={styles.center}>
        {loading
          ? <ActivityIndicator color={colors.brand.secondary} />
          : <Pressable accessibilityRole="button" onPress={() => void loadData()}>
              <Text style={styles.emptyText}>Cet événement est indisponible. Réessayer</Text>
            </Pressable>}
      </View>,
    );
  }

  const renderItem = ({ item }: { item: ListItem; index: number }) => {
    if (item.kind === 'tabs') {
      const commentCount = lifecycleConfig.ratingsEnabled
        ? discussionComments.length + reviewComments.length
        : discussionComments.length;
      return (
        <EventAlbumTabBar
          value={tab}
          onChange={handleTabChange}
          counts={{
            photos: allPosts.length,
            comments: commentCount,
            people: peopleCount,
          }}
        />
      );
    }
    if (item.kind === 'photo-controls') {
      return (
        <View style={styles.controls}>
          <AlbumSourceFilters selected={sourceFilter} counts={counts} onSelect={setSourceFilter} />
          <AlbumContributorStrip
            contributors={contributors}
            selectedId={contributorId}
            onSelect={setContributorId}
            onAdd={handleContribute}
          />
        </View>
      );
    }
    if (item.kind === 'post') {
      return (
        <AlbumPostCard
          post={item.post}
          category={event.category}
          onMediaError={markCoverFailed}
          onPressMedia={(post, index) => {
            setViewerIndex(index);
            setCommentsSheetOpen(false);
            void openPostComments(post);
          }}
          onPressComments={(post) => {
            setViewerIndex(0);
            setCommentsSheetOpen(true);
            void openPostComments(post);
          }}
          onSelectReaction={handleSelectReaction}
        />
      );
    }
    if (item.kind === 'prompt') {
      if (!photoEligibility.allowed || !session || event.cancelled_at) return null;
      return (
        <AlbumContributionPrompt
          title={lifecycleConfig.contributionTitle}
          description={lifecycleConfig.contributionDescription}
          cta={lifecycleConfig.contributionCta}
          thumbnailUrls={[...officialUrls, ...submissions.map((entry) => entry.url)]}
          onPress={handleContribute}
          disabled={!photoEligibility.allowed && !!session}
        />
      );
    }
    if (item.kind === 'composer') {
      return (
        <AlbumDiscussionComposer
          memory={memory && canShareMemory} onMemoryChange={canShareMemory ? setMemory : undefined}
          mentions={discussionMentions} onMentionsChange={setDiscussionMentions}
          value={discussionDraft}
          onChangeText={setDiscussionDraft}
          onSubmit={() => {
            void handleSubmitDiscussion();
          }}
          submitting={submittingDiscussion}
          ratingsEnabled={lifecycleConfig.ratingsEnabled && !isOwner}
          ratingHint={
            lifecycleConfig.ratingsEnabled
              ? isOwner
                ? 'L’organisateur ne note pas son propre événement.'
                : null
              : 'Les avis notés s’ouvrent une fois l’événement terminé.'
          }
          rating={discussionRating}
          onChangeRating={setDiscussionRating}
          onFocus={() => {
            composerFocused.current = true;
            // A newly opening keyboard will resize the list and trigger onLayout.
            if (Keyboard.isVisible()) revealComposer();
          }}
          onBlur={() => { composerFocused.current = false; }}
          onLayout={() => { if (composerFocused.current) requestAnimationFrame(revealComposer); }}
        />
      );
    }
    if (item.kind === 'info') {
      return (
        <View style={styles.section}>
          <Card padding="lg">
            <Text style={styles.sectionTitle}>À propos de ce moment</Text>
            <Text style={styles.body}>{event.description}</Text>
            <Pressable
              style={styles.linkButton}
              onPress={showEventDetails}
            >
              <Text style={styles.linkText}>Voir tous les détails de l’événement</Text>
            </Pressable>
          </Card>
        </View>
      );
    }
    if (item.kind === 'comment') {
      return (
        <View style={styles.commentCard}>
          <UserAvatar
            uri={item.comment.author?.avatar_url}
            name={item.comment.author?.display_name || 'Membre'}
            size={40}
          />
          <View style={styles.commentContent}>
            {item.comment.id === commentId && <Text style={styles.linkText}>Commentaire sélectionné</Text>}
            <View style={styles.commentHeader}>
              <Text style={styles.commentAuthor}>
                {item.comment.author?.display_name || 'Membre'}
              </Text>
              <Text style={styles.commentDate}>
                {formatTimeAgo(item.comment.created_at)}
              </Text>
            </View>
            {item.comment.rating != null ? (
              <View style={styles.rating}>
                <Star size={15} color={colors.brand.warning} fill={colors.brand.warning} />
                <Text style={styles.ratingText}>{item.comment.rating}/5</Text>
              </View>
            ) : null}
            <Text style={styles.body}><MentionText comment={item.comment} /></Text>
          </View>
        </View>
      );
    }
    if (item.kind === 'people') {
      const people = new Map<string, AlbumContributor>();
      contributors.forEach((person) => people.set(person.id, person));
      likers.forEach((person) =>
        people.set(person.id, {
          id: person.id,
          name: person.display_name,
          avatarUrl: person.avatar_url,
        }),
      );
      return (
        <View style={styles.section}>
          <View style={styles.peopleHeading}>
            <Users size={20} color={colors.brand.secondary} />
            <Text style={styles.sectionTitle}>
              {people.size} personne{people.size > 1 ? 's' : ''}
            </Text>
          </View>
          {[...people.values()].map((person) => (
            <Pressable
              key={person.id}
              style={styles.personRow}
              onPress={() => router.push(`/community/${person.id}` as never)}
              accessibilityRole="button"
              accessibilityLabel={`Profil de ${person.name}`}
            >
              <UserAvatar uri={person.avatarUrl} name={person.name} size={44} />
              <Text style={styles.personName}>{person.name}</Text>
            </Pressable>
          ))}
          {people.size === 0 ? <Text style={styles.emptyText}>Personne à afficher.</Text> : null}
        </View>
      );
    }
    return (
      <View style={styles.empty}>
        <MessageCircle size={26} color={colors.brand.textSecondary} />
        <Text style={styles.emptyText}>{item.message}</Text>
      </View>
    );
  };

  const list = (
    <GestureDetector gesture={nativeScroll}>
      <AnimatedFlatList
        ref={listRef}
        data={items}
        keyExtractor={(item, index) =>
          item.kind === 'post'
            ? item.post.id
            : item.kind === 'comment'
              ? item.comment.id
              : `${item.kind}:${index}`
        }
        renderItem={renderItem}
        onScrollToIndexFailed={(info) => {
          listRef.current?.scrollToOffset({
            offset: Math.max(0, info.averageItemLength * info.index),
            animated: false,
          });
        }}
        onLayout={revealComposer}
        stickyHeaderIndices={[1]}
        style={styles.list}
        ListHeaderComponent={
          <EventAlbumHero
            event={event}
            lifecycle={lifecycle}
            config={lifecycleConfig}
            people={likers.map((person) => ({
              id: person.id,
              name: person.display_name,
              avatarUrl: person.avatar_url,
            }))}
            peopleCount={likers.length}
            onCoverError={markCoverFailed}
          />
        }
        onScroll={(event) => {
          scrollY.value = event.nativeEvent.contentOffset.y;
          offsets.current[activeTabRef.current] = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        bounces={false}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />
    </GestureDetector>
  );

  return (
    <>
      {renderAlbum(
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          enabled={tab === 'comments'}
          style={[styles.listHost, tab === 'comments' && { paddingBottom: androidOverlap ?? 0 }]}
        >
          {list}
        </KeyboardAvoidingView>,
      )}
      {profile?.id ? (
        <EventPhotoContributionModal
          visible={contributionOpen}
          eventId={event.id}
          eventTitle={event.title}
          userId={profile.id}
          onClose={() => setContributionOpen(false)}
          onSubmitted={() => {
            setContributionOpen(false);
            void loadData(true);
          }}
        />
      ) : null}
      <GuestGateModal
        visible={guestGate != null}
        title={guestGate ?? 'Connexion'}
        onClose={() => setGuestGate(null)}
        onSignUp={() => {
          setGuestGate(null);
          router.push('/auth/register' as never);
        }}
        onSignIn={() => {
          setGuestGate(null);
          router.push('/auth/login' as never);
        }}
      />
      <AlbumPostCommentsSheet
        visible={commentsPost != null}
        targetKey={commentsPost?.id}
        postAuthorName={commentsPost?.authorName || 'Membre'}
        createdAt={commentsPost?.createdAt}
        caption={commentsPost?.caption}
        imageUris={commentsPost?.media.map((media) => media.uri) ?? []}
        imageIndex={viewerIndex}
        reactionCounts={
          commentsPost
            ? reactionByPost[commentsPost.id]?.counts || commentsPost.reactionCounts
            : undefined
        }
        selectedReaction={
          commentsPost
            ? (reactionByPost[commentsPost.id]?.selected ?? commentsPost.viewerReaction ?? null)
            : null
        }
        onSelectReaction={(type) => {
          if (commentsPost) handleSelectReaction(commentsPost, type);
        }}
        focusCommentId={commentId}
        comments={postThread}
        commentsOpen={commentsSheetOpen}
        onCommentsOpenChange={setCommentsSheetOpen}
        loading={postThreadLoading}
        submitting={postThreadSubmitting}
        onSubmit={submitPostComment}
        onClose={() => {
          setCommentsSheetOpen(false);
          setCommentsPost(null);
          setActiveAlbumPostId(null);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.brand.page,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  listHost: { flex: 1 },
  list: {
    flex: 1,
    backgroundColor: colors.brand.surface,
  },
  listContent: {
    paddingBottom: spacing.xxl,
  },
  controls: {
    backgroundColor: colors.brand.page,
  },
  section: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.h4,
    color: colors.brand.text,
  },
  body: {
    ...typography.body,
    color: colors.brand.text,
    lineHeight: 23,
  },
  linkButton: {
    minHeight: 44,
    marginTop: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.md,
    backgroundColor: colors.brand.tint,
  },
  linkText: {
    ...typography.bodySmall,
    color: colors.brand.secondary,
    fontWeight: '800',
  },
  commentCard: {
    marginHorizontal: spacing.md,
    marginVertical: spacing.xs,
    padding: spacing.md,
    flexDirection: 'row',
    gap: spacing.sm,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.brand.surface,
  },
  commentContent: {
    flex: 1,
    gap: 5,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  commentAuthor: {
    ...typography.bodySmall,
    color: colors.brand.text,
    fontWeight: '800',
  },
  commentDate: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    ...typography.caption,
    color: colors.brand.text,
    fontWeight: '700',
  },
  peopleHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  personRow: {
    minHeight: 60,
    paddingHorizontal: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.brand.line,
  },
  personName: {
    ...typography.body,
    color: colors.brand.text,
    fontWeight: '700',
  },
  empty: {
    margin: spacing.md,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.brand.surface,
  },
  emptyText: {
    ...typography.body,
    color: colors.brand.textSecondary,
    textAlign: 'center',
  },
});
