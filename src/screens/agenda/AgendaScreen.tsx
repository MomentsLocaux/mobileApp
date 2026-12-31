import { HiddenMoments } from '@/components/agenda/HiddenMoments';
import { AnalyticsService } from '@/services/analytics.service';
import { AgendaMoments } from '@/components/agenda/AgendaMoments';
import { readLivedIds, setLived } from '@/services/agenda-memories';
import { CancelledMoment } from '@/components/agenda/CancelledMoment';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronDown, ChevronUp, Compass, SlidersHorizontal } from 'lucide-react-native';
import { AppBackground, BrandIcon, DiscoveryLoadingState, EmptyState, SlidingSegmentedControl, UserAvatar } from '@/components/ui';
import { GuestGateModal } from '@/components/auth/GuestGateModal';
import { AgendaBucketRow } from '@/components/agenda/AgendaBucketRow';
import { AgendaEmptyIllustration } from '@/components/agenda/AgendaEmptyIllustration';
import { useAgendaSwipeActions } from '@/components/agenda/AgendaSwipeAction';
import { AgendaEventRow } from '@/components/agenda/AgendaEventRow';
import { AgendaLikedRangeModal } from '@/components/agenda/AgendaLikedRangeModal';
import { AgendaMonthGrid } from '@/components/agenda/AgendaMonthGrid';
import { AgendaCountLabel, AgendaWeekStrip } from '@/components/agenda/AgendaWeekStrip';
import { FavoritesMapView } from '@/components/favorites/FavoritesMapView';
import { NavigationOptionsSheet } from '@/components/search/NavigationOptionsSheet';
import { features } from '@/config/features';
import { borderRadius, colors, spacing, typography } from '@/constants/theme';
import { MapFiltersSheet, defaultViewportDraft } from '@/components/search/MapFiltersSheet';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { useAuth } from '@/hooks';
import { useEventPublishSurfaces } from '@/hooks/useEventPublishSurfaces';
import { AgendaService } from '@/services/agenda.service';
import { EventCardStatsService, type EventCardStats } from '@/services/event-card-stats.service';
import { useFavoritesStore } from '@/store/favoritesStore';
import { useEventPreviewStore } from '@/store/eventPreviewStore';
import { useLikesStore } from '@/store/likesStore';
import { useAuthStore } from '@/state/auth';
import type { CommunityMember } from '@/types/community';
import type { EventWithCreator } from '@/types/database';
import { ensureEventHearted, isEventHearted, removeEventHeart, toggleEventHeart } from '@/utils/event-heart';
import { isEventPast } from '@/utils/event-status';
import { sharePublishedEvent } from '@/utils/event-share';
import { withUpdatedLikeCount } from '@/utils/likes-count';
import { prefetchEventMedia } from '@/utils/prefetch-event-media';
import { CONTRIBUTION_FAB_STACK_SPACE } from '@/utils/contribution-fab';
import {
  AGENDA_BUCKET_COPY,
  buildMonthGrid,
  isAvailableAgendaMoment,
  buildWeekDays,
  countAgendaDayActivities,
  eventOverlapsLocalRange,
  filterAgendaBucketEvents,
  resolveAgendaBucket,
  filterAgendaContentEvents,
  groupAgendaEventsByDay,
  isSameLocalDay,
  likedEventsInRange,
  shiftMonth,
  toLocalDateKey,
  type AgendaBucketId,
  visibleAgendaBuckets,
} from '@/utils/agenda';

type Props = {
  presentation?: 'tab' | 'modal';
};

type HubTab = 'moments' | 'agenda' | 'following' | 'hidden';

const HUB_TABS = [
  { value: 'moments' as const, label: 'Mes moments' },
  { value: 'agenda' as const, label: 'Calendrier' },
  { value: 'following' as const, label: 'Suivis' },
  { value: 'hidden' as const, label: 'Masqués' },
];

export default function AgendaScreen(props: Props) {
  const account = useAuthStore(state => state.session?.user.id);
  return <AccountAgenda key={account ?? 'guest'} {...props} />;
}

function AccountAgenda({ presentation = 'tab' }: Props) {
  const router = useRouter();
  useTaxonomy();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [agendaFilters, setAgendaFilters] = useState(defaultViewportDraft);
  const activeAgendaFilterCount = [agendaFilters.categories, agendaFilters.subcategories, agendaFilters.duration].filter(values => values.length > 0).length;
  const { day: dayParam } = useLocalSearchParams<{ day?: string }>();
  const appliedDayRef = useRef<string | null>(null);
  const insets = useSafeAreaInsets();
  const { profile, session, isLoading } = useAuth();
  const publishSurfaces = useEventPublishSurfaces();
  const replaceFavorites = useFavoritesStore((state) => state.replaceFavorites);
  const replaceLikes = useLikesStore((state) => state.replaceLikes);
  const favorites = useFavoritesStore((state) => state.favorites);
  const { likedEventIds } = useLikesStore();
  const isModal = presentation === 'modal';

  const [hubTab, setHubTab] = useState<HubTab>(dayParam ? 'agenda' : 'moments');
  const [anchor, setAnchor] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => new Date());
  const [calendarExpanded, setCalendarExpanded] = useState(false);
  const [rangeStart, setRangeStart] = useState<Date | null>(null);
  const [rangeEnd, setRangeEnd] = useState<Date | null>(null);
  const [likedModalOpen, setLikedModalOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const dayKey = typeof dayParam === 'string' ? dayParam : undefined;
  useEffect(() => {
    if (!dayKey || appliedDayRef.current === dayKey) return;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
    if (!match) return;
    const parsed = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (Number.isNaN(parsed.getTime())) return;
    appliedDayRef.current = dayKey;
    setHubTab('agenda');
    setCalendarExpanded(false);
    setSelectedBucket('interested');
    setShowMap(false);
    setAnchor(parsed);
    setSelectedDay(parsed);
  }, [dayKey]);
  const [selectedBucket, setSelectedBucket] = useState<AgendaBucketId | null>('interested');
  const [showMap, setShowMap] = useState(false);
  const [interestedEvents, setInterestedEvents] = useState<EventWithCreator[]>([]);
  const [participatingEvents, setParticipatingEvents] = useState<EventWithCreator[]>([]);
  const [organizingEvents, setOrganizingEvents] = useState<EventWithCreator[]>([]);
  const [followedMembers, setFollowedMembers] = useState<CommunityMember[]>([]);
  const [livedEvents, setLivedEvents] = useState<EventWithCreator[]>([]);
  const [savingMemory, setSavingMemory] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const memoryVersion = useRef(0);
  const savingRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [navEvent, setNavEvent] = useState<EventWithCreator | null>(null);
  const calendarScroll = useMemo(() => Gesture.Native(), []);
  const [mapPreviewEvent, setMapPreviewEvent] = useState<EventWithCreator | null>(null);
  const [statsByEventId, setStatsByEventId] = useState<Record<string, EventCardStats>>({});
  const [pendingHeartIds, setPendingHeartIds] = useState<Set<string>>(() => new Set());
  const [removed, setRemoved] = useState<EventWithCreator | null>(null);
  useEffect(() => {
    if (!removed) return;
    const timeout = setTimeout(() => setRemoved(null), 6000);
    return () => clearTimeout(timeout);
  }, [removed]);
  const pendingHeartRef = useRef(new Set<string>());
  const loadVersion = useRef(0);
  const { closeSwipe, handleSwipeStart } = useAgendaSwipeActions();

  useEffect(() => {
    closeSwipe();
  }, [selectedDay, hubTab, selectedBucket, showMap, calendarExpanded, likedModalOpen, filtersOpen, rangeStart, rangeEnd, closeSwipe]);
  useFocusEffect(useCallback(() => closeSwipe, [closeSwipe]));

  const ownerId = session?.user.id ?? null;
  useEffect(() => setRemoved(null), [ownerId]);
  const flags = useMemo(
    () => ({ checkin: features.checkin, eventCreate: features.eventCreate }),
    [],
  );
  const buckets = useMemo(() => visibleAgendaBuckets(flags), [flags]);
  const monthDays = useMemo(() => buildMonthGrid(anchor), [anchor]);
  const weekDays = useMemo(() => buildWeekDays(selectedDay), [selectedDay]);

  const membership = useMemo(
    () => ({
      interestedIds: interestedEvents.map((event) => event.id),
      participatingIds: participatingEvents.map((event) => event.id),
      organizingIds: organizingEvents.map((event) => event.id),
    }),
    [interestedEvents, organizingEvents, participatingEvents],
  );

  const allEvents = useMemo(() => {
    const byId = new Map<string, EventWithCreator>();
    for (const event of [...interestedEvents, ...participatingEvents, ...organizingEvents]) {
      byId.set(event.id, event);
    }
    return Array.from(byId.values());
  }, [interestedEvents, organizingEvents, participatingEvents]);

  const load = useCallback(async () => {
    const version = ++loadVersion.current;
    const memoryAtStart = memoryVersion.current;
    const isCurrent = () => version === loadVersion.current && useAuthStore.getState().session?.user.id === ownerId;
    if (!session || !ownerId) {
      replaceFavorites([]);
      replaceLikes([]);
      setInterestedEvents([]);
      setParticipatingEvents([]);
      setOrganizingEvents([]);
      setFollowedMembers([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [hearts, participatingIds, organizing, follows, memories] = await Promise.all([
        AgendaService.listHeartMembership(ownerId),
        flags.checkin ? AgendaService.listParticipatingEventIds(ownerId) : Promise.resolve([] as string[]),
        flags.eventCreate ? AgendaService.listOrganizingEvents(ownerId) : Promise.resolve([] as EventWithCreator[]),
        AgendaService.listFollowedMembers(ownerId).catch(() => []),
        readLivedIds(ownerId).catch(() => null),
      ]);
      const { interestedIds, favoriteIds, likedIds } = hearts;
      const neededIds = Array.from(new Set([...interestedIds, ...participatingIds, ...(memories ?? []), ...organizing.map((event) => event.id)]));
      const fetched = await AgendaService.getEventsByIds(neededIds);
      if (!isCurrent()) return;
      const byId = new Map(fetched.map((event) => [event.id, event]));
      for (const event of organizing) {
        if (!byId.has(event.id)) byId.set(event.id, event);
      }
      const interested = interestedIds.map((id) => byId.get(id)).filter(Boolean) as EventWithCreator[];
      const participating = participatingIds.map((id) => byId.get(id)).filter(Boolean) as EventWithCreator[];
      setLoadError(memories === null);
      if (memories && memoryAtStart === memoryVersion.current && !savingRef.current) {
        const ids = new Set(memories);
        setLivedEvents(fetched.filter(event => ids.has(event.id)));
      }
      setInterestedEvents(interested);
      setParticipatingEvents(participating);
      setOrganizingEvents(organizing);
      const favoriteSet = new Set(favoriteIds);
      replaceFavorites(interested.filter((event) => favoriteSet.has(event.id)));
      replaceLikes(likedIds);
      setMapPreviewEvent((current) => current ? interested.find((event) => event.id === current.id && !event.cancelled_at) ?? null : null);
      setFollowedMembers(
        follows.map((row) => ({
          user_id: row.user_id,
          display_name: row.display_name,
          avatar_url: row.avatar_url,
          city: row.city,
          events_created_count: 0,
          followers_count: 0,
        })),
      );
    } catch (error) {
      if (isCurrent()) setLoadError(true);
      console.warn('load agenda', error);
    } finally {
      if (isCurrent()) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [flags.checkin, flags.eventCreate, ownerId, replaceFavorites, replaceLikes, session]);

  useFocusEffect(useCallback(() => {
    setNow(new Date());
    if (ownerId) AnalyticsService.track('agenda_viewed');
    const timer = setInterval(() => setNow(new Date()), 60_000);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') setNow(new Date());
    });
    return () => { clearInterval(timer); subscription.remove(); };
  }, [ownerId]));

  useFocusEffect(
    useCallback(() => {
      void load();
      return () => { loadVersion.current += 1; };
    }, [load]),
  );

  const livedIds = useMemo(() => new Set(livedEvents.map(event => event.id)), [livedEvents]);
  const personalEvents = useMemo(() => filterAgendaContentEvents(
    [...allEvents, ...livedEvents.filter(event => isEventPast(event, now))], agendaFilters,
  ), [allEvents, livedEvents, agendaFilters, now]);

  const toggleMemory = async (event: EventWithCreator) => {
    if (!ownerId || savingRef.current) return;
    savingRef.current = true;
    memoryVersion.current++;
    setSavingMemory(true);
    const mark = !livedIds.has(event.id);
    try {
      await setLived(ownerId, event.id, mark);
      setLivedEvents(previous => mark ? [...previous, event] : previous.filter(item => item.id !== event.id));
    } catch {
      Alert.alert('Souvenir non enregistré', 'Réessaie sur cet appareil dans un instant.');
    } finally {
      memoryVersion.current++;
      savingRef.current = false;
      setSavingMemory(false);
    }
  };

  const filteredEvents = useMemo(() => filterAgendaContentEvents(allEvents, agendaFilters), [allEvents, agendaFilters]);
  const filteredInterestedEvents = useMemo(() => filterAgendaContentEvents(interestedEvents, agendaFilters), [interestedEvents, agendaFilters]);

  useEffect(() => {
    setMapPreviewEvent(current => current && filteredEvents.some(event => event.id === current.id && !event.cancelled_at) ? current : null);
  }, [filteredEvents]);

  const nextCancellation = filteredEvents
    .filter(event => event.cancelled_at && Date.parse(event.starts_at) >= now.getTime() &&
      !eventOverlapsLocalRange(event, selectedDay, selectedDay))
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
    .find(event => {
      const bucket = resolveAgendaBucket(event, membership, now);
      return bucket && buckets.includes(bucket);
    });
  const dayCount = useMemo(
    () => countAgendaDayActivities(filteredEvents, selectedDay, membership, flags, now),
    [filteredEvents, flags, membership, now, selectedDay],
  );
  const markedKeys = useMemo(() => {
    const marked = new Set<string>();
    const days = calendarExpanded ? monthDays : weekDays;
    for (const day of days) {
      if (filteredInterestedEvents.some((event) => eventOverlapsLocalRange(event, day, day))) marked.add(toLocalDateKey(day));
    }
    return marked;
  }, [calendarExpanded, filteredInterestedEvents, monthDays, weekDays]);
  const likedRangeEvents = useMemo(
    () => (rangeStart ? likedEventsInRange(filteredInterestedEvents, rangeStart, rangeEnd ?? rangeStart) : []),
    [filteredInterestedEvents, rangeEnd, rangeStart],
  );

  const bucketCounts = useMemo(() => {
    const counts = {} as Record<AgendaBucketId, number>;
    for (const bucket of buckets) {
      counts[bucket] = filterAgendaBucketEvents(filteredEvents, bucket, membership, {
        day: bucket === 'past' ? null : selectedDay,
        now,
      }).length;
    }
    return counts;
  }, [filteredEvents, buckets, membership, now, selectedDay]);

  const bucketEvents = useMemo(() => {
    if (!selectedBucket || hubTab !== 'agenda') return [];
    return filterAgendaBucketEvents(filteredEvents, selectedBucket, membership, {
      day: selectedBucket === 'past' ? null : selectedDay,
      now,
    });
  }, [filteredEvents, hubTab, membership, now, selectedBucket, selectedDay]);

  const groupedBucketEvents = useMemo(() => groupAgendaEventsByDay(bucketEvents), [bucketEvents]);
  const likesSet = useMemo(() => new Set(likedEventIds), [likedEventIds]);
  const favoritesSet = useMemo(() => new Set(favorites.map((event) => event.id)), [favorites]);
  const heartedIds = useMemo(() => new Set([...likesSet, ...favoritesSet]), [likesSet, favoritesSet]);
  const bucketEventIdsKey = useMemo(() => bucketEvents.map((event) => event.id).join(','), [bucketEvents]);

  useEffect(() => {
    let cancelled = false;
    const eventIds = bucketEventIdsKey ? bucketEventIdsKey.split(',') : [];
    if (!eventIds.length) {
      setStatsByEventId({});
      return;
    }
    void EventCardStatsService.getStatsForEvents(eventIds, ownerId)
      .then((stats) => {
        if (!cancelled) setStatsByEventId(stats);
      })
      .catch(() => {
        if (!cancelled) setStatsByEventId({});
      });
    return () => {
      cancelled = true;
    };
  }, [bucketEventIdsKey, ownerId]);

  const openEvent = useCallback((event: EventWithCreator) => {
    useEventPreviewStore.getState().prepareEventDetail(event);
    prefetchEventMedia(event);
    router.push(`/events/${event.id}` as any);
  }, [router]);

  const openAlbum = (event: EventWithCreator) => {
    if (features.eventAlbum && isAvailableAgendaMoment(event)) router.push(`/events/${event.id}/album` as never);
  };

  const showInCalendar = (event: EventWithCreator) => {
    const day = new Date(event.starts_at);
    setSelectedDay(day);
    setAnchor(day);
    setCalendarExpanded(false);
    setSelectedBucket(resolveAgendaBucket(event, membership, now));
    setShowMap(false);
    setHubTab('agenda');
  };

  const handleShareEvent = useCallback(async (event: EventWithCreator) => {
    try {
      await sharePublishedEvent(event);
    } catch {
      Alert.alert('Erreur', 'Impossible d’ouvrir le partage pour le moment.');
    }
  }, []);

  const handleChangeHeart = useCallback(
    async (event: EventWithCreator, action: 'toggle' | 'remove' | 'restore') => {
      if (!ownerId || pendingHeartRef.current.has(event.id)) return;
      pendingHeartRef.current.add(event.id);
      loadVersion.current += 1;
      setPendingHeartIds(new Set(pendingHeartRef.current));
      const before = {
        isLiked: likesSet.has(event.id),
        isFavorite: favoritesSet.has(event.id),
      };
      const self = {
        id: ownerId,
        display_name: profile?.display_name || 'Moi',
        avatar_url: profile?.avatar_url || null,
        is_followed: false,
      };
      const updateStats = (afterLiked: boolean) => {
        setStatsByEventId((prev) => ({
          ...prev,
          [event.id]: EventCardStatsService.applyLikeToggle(
            event.id,
            before.isLiked,
            afterLiked,
            self,
            ownerId,
            prev[event.id] ?? {
              viewsCount: 0,
              friendsGoingCount: 0,
              likesCount: event.likes_count ?? 0,
              likers: [],
            },
          ),
        }));
      };
      try {
        const after = await (action === 'restore'
          ? ensureEventHearted(ownerId, event, before)
          : action === 'remove'
            ? removeEventHeart(ownerId, event)
            : toggleEventHeart(ownerId, event, before));
        loadVersion.current += 1;
        updateStats(after.isLiked);

        const hearted = isEventHearted(after.isLiked, after.isFavorite);
        if (!hearted && !event.cancelled_at) setRemoved(event);
        else setRemoved(current => current?.id === event.id ? null : current);
        const patch = (list: EventWithCreator[]) =>
          withUpdatedLikeCount(list, event.id, before.isLiked, after.isLiked);
        setInterestedEvents((prev) => {
          const next = patch(prev);
          if (hearted) {
            if (next.some((item) => item.id === event.id)) return next;
            return [event, ...next];
          }
          return next.filter((item) => item.id !== event.id);
        });
        setParticipatingEvents(patch);
        setOrganizingEvents(patch);
        setMapPreviewEvent((current) => current?.id === event.id
          ? hearted ? patch([current])[0] : null
          : current);

      } catch (error) {
        console.warn('toggle agenda heart', error);
        if (useAuthStore.getState().session?.user.id !== ownerId) return;
        updateStats(useLikesStore.getState().isLiked(event.id));
        await load();
        Alert.alert('Enregistrement impossible', 'Le changement n’a pas pu être confirmé. Réessaie dans un instant.');
      } finally {
        pendingHeartRef.current.delete(event.id);
        setRefreshing(false);
        setPendingHeartIds(new Set(pendingHeartRef.current));
      }
    },
    [
      favoritesSet,
      likesSet,
      load,
      ownerId,
      profile?.avatar_url,
      profile?.display_name,
    ],
  );

  const handleToggleHeart = useCallback((event: EventWithCreator) => handleChangeHeart(event, 'toggle'), [handleChangeHeart]);
  const undo = removed && !heartedIds.has(removed.id) ? (
    <View style={styles.undo}>
      <Text accessibilityLiveRegion="polite" numberOfLines={2} style={styles.undoText}>
        Retiré des favoris · {removed.title}
      </Text>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Annuler le retrait des favoris"
        disabled={pendingHeartIds.has(removed.id)} style={styles.undoButton}
        onPress={() => void handleChangeHeart(removed, 'restore')}>
        <Text style={styles.undoLabel}>Annuler</Text>
      </TouchableOpacity>
    </View>
  ) : null;
  const handleRemoveHeart = useCallback((event: EventWithCreator) => handleChangeHeart(event, 'remove'), [handleChangeHeart]);

  const handleCreate = () => {
    if (!features.eventCreate) return;
    router.push(publishSurfaces.routes.eventFormStepper as any);
  };

  const closeModal = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/map' as any);
  };

  if (isLoading || (loading && session)) {
    return (
      <View style={styles.centered}>
        <AppBackground />
        <DiscoveryLoadingState
          title="On prépare ton agenda…"
          subtitle="Tes moments notés arrivent…"
        />
      </View>
    );
  }

  if (!session) {
    return (
      <View style={styles.centered}>
        <AppBackground />
        <GuestGateModal
          visible
          title="Accéder à votre agenda"
          onClose={() => router.replace('/(tabs)/map' as any)}
          onSignUp={() => router.replace('/auth/register' as any)}
          onSignIn={() => router.replace('/auth/login' as any)}
        />
      </View>
    );
  }

  const emptyHub = allEvents.length === 0;

  return (
    <View style={styles.container}>
      <AppBackground />
      <View style={[styles.content, { paddingTop: isModal ? spacing.md : insets.top + spacing.xs }]}>
        <View style={styles.headerRow}>
          {isModal ? (
            <TouchableOpacity
              style={styles.iconButton}
              onPress={closeModal}
              accessibilityRole="button"
              accessibilityLabel="Fermer"
            >
              <BrandIcon name="close" size={20} />
            </TouchableOpacity>
          ) : (
            <View style={styles.iconButtonGhost} />
          )}
          <Text style={styles.title}>Mon agenda</Text>
          {hubTab !== 'following' && hubTab !== 'hidden' ? <TouchableOpacity
            testID="agenda-filters-open"
            style={[styles.filterButton, activeAgendaFilterCount > 0 && styles.filterButtonActive]}
            accessibilityRole="button"
            accessibilityLabel={`Filtrer ton agenda${activeAgendaFilterCount ? `, ${activeAgendaFilterCount} filtres actifs` : ''}`}
            onPress={() => { closeSwipe(); setFiltersOpen(true); }}
          >
            <SlidersHorizontal size={20} color={colors.brand.text} />
            {activeAgendaFilterCount > 0 ? <Text style={styles.filterCount}>{activeAgendaFilterCount}</Text> : null}
          </TouchableOpacity> : <View style={styles.iconButtonGhost} /> }
        </View>

        <SlidingSegmentedControl<HubTab>
          value={hubTab}
          options={isModal ? HUB_TABS.slice(0, 2) : HUB_TABS}
          compact={!isModal}
          onChange={setHubTab}
          accessibilityLabel="Sections de mon agenda"
        />
        {loadError && (
          <TouchableOpacity accessibilityRole="button" style={styles.albumLink} onPress={() => void load()}>
            <Text style={styles.albumText}>Agenda incomplet · Réessayer</Text>
          </TouchableOpacity>
        )}
        {hubTab === 'hidden' && !isModal ? (
          <HiddenMoments onOpen={openEvent} />
        ) : hubTab === 'moments' ? (
          <AgendaMoments heartedIds={heartedIds} pendingIds={pendingHeartIds}
            onShare={handleShareEvent} onToggleHeart={handleToggleHeart} events={personalEvents} livedIds={livedIds} now={now}
            filtered={activeAgendaFilterCount > 0} refreshing={refreshing} saving={savingMemory}
            onRefresh={() => { setRefreshing(true); setNow(new Date()); void load(); }}
            onOpen={openEvent} onAlbum={openAlbum} onCalendar={showInCalendar}
            onMark={toggleMemory} onRemove={handleRemoveHeart}
            onExplore={() => router.push('/(tabs)/map' as never)} onFilters={() => setFiltersOpen(true)}
          />
        ) : hubTab === 'following' && !isModal ? (
          <ScrollView
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  void load();
                }}
                tintColor={colors.brand.secondary}
              />
            }
          >
            {followedMembers.length === 0 ? (
              <EmptyState
                icon={Compass}
                title="Aucun profil suivi"
                subtitle="Suivez des membres depuis la communauté pour les retrouver ici."
                ctaLabel="Découvrir la communauté"
                onCtaPress={() => router.push('/(tabs)/community' as any)}
              />
            ) : (
              followedMembers.map((member) => (
                <TouchableOpacity
                  key={member.user_id}
                  style={styles.memberCard}
                  onPress={() => router.push(`/community/${member.user_id}` as any)}
                  accessibilityRole="button"
                  accessibilityLabel={member.display_name}
                >
                  <UserAvatar uri={member.avatar_url} name={member.display_name} size={52} />
                  <View style={styles.memberBody}>
                    <Text style={styles.memberName}>{member.display_name}</Text>
                    <Text style={styles.memberMeta}>{member.city || 'Membre'}</Text>
                  </View>
                  <BrandIcon name="users" size={18} color={colors.brand.textSecondary} />
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        ) : (
          <View style={styles.agendaBody}>
            {calendarExpanded ? (
              <AgendaMonthGrid
                days={monthDays}
                month={anchor}
                today={now}
                rangeStart={rangeStart}
                rangeEnd={rangeEnd}
                markedKeys={markedKeys}
                onSelect={(day) => {
                  setSelectedDay(day);
                  setAnchor(day);
                  setSelectedBucket(null);
                  setShowMap(false);
                  const extending = rangeStart && !rangeEnd && !isSameLocalDay(rangeStart, day);
                  if (extending && rangeStart) {
                    const forward = rangeStart.getTime() <= day.getTime();
                    setRangeStart(forward ? rangeStart : day);
                    setRangeEnd(forward ? day : rangeStart);
                  } else if (rangeStart && rangeEnd && !isSameLocalDay(rangeStart, rangeEnd)) {
                    setRangeStart(day);
                    setRangeEnd(null);
                  } else {
                    setRangeStart(day);
                    setRangeEnd(null);
                  }
                  setLikedModalOpen(true);
                }}
                onShiftMonth={(delta) => setAnchor(shiftMonth(anchor, delta))}
              />
            ) : (
              <AgendaWeekStrip
                days={weekDays}
                selected={selectedDay}
                today={now}
                markedKeys={markedKeys}
                onSelect={(day) => {
                  setSelectedDay(day);
                  setAnchor(day);
                  setShowMap(false);
                }}
                onShiftWeek={(delta) => {
                  const next = new Date(selectedDay);
                  next.setDate(selectedDay.getDate() + delta * 7);
                  setSelectedDay(next);
                  setAnchor(next);
                }}
              />
            )}
            <TouchableOpacity
              style={styles.calendarToggle}
              onPress={() => {
                if (!calendarExpanded) setAnchor(selectedDay);
                setCalendarExpanded((open) => !open);
              }}
              accessibilityRole="button"
              accessibilityLabel={calendarExpanded ? 'Réduire le calendrier à la semaine' : 'Ouvrir le calendrier du mois'}
            >
              {calendarExpanded ? (
                <ChevronUp size={18} color={colors.brand.textSecondary} />
              ) : (
                <ChevronDown size={18} color={colors.brand.textSecondary} />
              )}
              <Text style={styles.calendarToggleLabel}>{calendarExpanded ? 'Semaine' : 'Mois'}</Text>
            </TouchableOpacity>
            <GestureDetector gesture={calendarScroll}>
            <ScrollView
              style={styles.agendaScroll}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  enabled={!(showMap && selectedBucket === 'interested' && mapPreviewEvent)}
                  refreshing={refreshing}
                  onRefresh={() => {
                    closeSwipe();
                    setRefreshing(true);
                    void load();
                  }}
                  tintColor={colors.brand.secondary}
                />
              }
            >
            {nextCancellation && (
              <TouchableOpacity accessibilityRole="button" style={styles.albumLink} onPress={() => {
                const day = new Date(nextCancellation.starts_at);
                setSelectedDay(day);
                setAnchor(day);
                setSelectedBucket(resolveAgendaBucket(nextCancellation, membership, now));
                setShowMap(false);
              }}>
                <Text style={styles.albumText}>
                  Annulé le {new Date(nextCancellation.starts_at).toLocaleDateString('fr-FR')} · {nextCancellation.title} · Voir les alternatives
                </Text>
              </TouchableOpacity>
            )}
            <AgendaCountLabel count={dayCount} />

            {buckets.map((bucket) => (
              <View key={bucket}>
                <AgendaBucketRow
                  bucket={bucket}
                  title={AGENDA_BUCKET_COPY[bucket].title}
                  count={bucketCounts[bucket] || 0}
                  expanded={selectedBucket === bucket}
                  onPress={() => {
                    setSelectedBucket((current) => (current === bucket ? null : bucket));
                    setShowMap(false);
                  }}
                />
                {selectedBucket === bucket ? (
                  <View style={styles.bucketDetail}>
                    {bucket === 'interested' ? (
                      <View style={styles.mapToggleRow}>
                        <TouchableOpacity
                          style={[styles.mapToggle, !showMap && styles.mapToggleActive]}
                          onPress={() => setShowMap(false)}
                        >
                          <Text style={[styles.mapToggleText, !showMap && styles.mapToggleTextActive]}>Liste</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.mapToggle, showMap && styles.mapToggleActive]}
                          onPress={() => setShowMap(true)}
                        >
                          <Text style={[styles.mapToggleText, showMap && styles.mapToggleTextActive]}>Carte</Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}
                    {bucketEvents.length === 0 ? (
                      <EmptyState
                        title={activeAgendaFilterCount ? 'Aucun moment avec ces filtres' : AGENDA_BUCKET_COPY[bucket].emptyTitle}
                        subtitle={activeAgendaFilterCount ? 'Essaie d’autres catégories ou durées pour cette période.' : AGENDA_BUCKET_COPY[bucket].emptySubtitle}
                        ctaLabel={activeAgendaFilterCount ? 'Modifier les filtres' : 'Découvrir les activités'}
                        onCtaPress={() => activeAgendaFilterCount ? setFiltersOpen(true) : router.push('/(tabs)/map' as any)}
                      />
                    ) : showMap && bucket === 'interested' ? (
                      <View style={styles.mapWrap}>
                        <FavoritesMapView
                          calendarScroll={calendarScroll}
                          events={bucketEvents.filter(item => !item.cancelled_at)}
                          selectedEvent={mapPreviewEvent}
                          currentUserId={profile?.id}
                          isHearted={
                            mapPreviewEvent
                              ? likesSet.has(mapPreviewEvent.id) || favoritesSet.has(mapPreviewEvent.id)
                              : false
                          }
                          onSelectEvent={(event) => {
                            setMapPreviewEvent(event);
                            prefetchEventMedia(event);
                          }}
                          onClearSelection={() => setMapPreviewEvent(null)}
                          onOpenDetails={openEvent}
                          onNavigate={setNavEvent}
                          onToggleHeart={handleToggleHeart}
                        />
                      </View>
                    ) : (
                      groupedBucketEvents.map((group) => (
                        <View key={group.key} style={styles.dayGroup}>
                          <Text accessibilityRole="header" style={styles.dayLabel}>
                            {group.label}
                          </Text>
                          {group.events.map((event) => event.cancelled_at ? (
                            <CancelledMoment key={event.id} event={event} onOpen={openEvent}
                              onRemove={() => void handleRemoveHeart(event)} />
                          ) : (
                            <View key={event.id}>
                            <AgendaEventRow
                              event={event}
                              stats={statsByEventId[event.id]}
                              liked={likesSet.has(event.id) || favoritesSet.has(event.id)}
                              pending={pendingHeartIds.has(event.id)}
                              onOpen={openEvent}
                              onRemove={handleRemoveHeart}
                              onSwipeStart={handleSwipeStart}
                              onToggleHeart={handleToggleHeart}
                              onShare={handleShareEvent}
                            />
                            {features.eventAlbum && isAvailableAgendaMoment(event) && (
                              <TouchableOpacity accessibilityRole="button"
                                accessibilityLabel={'Voir l’album de ' + event.title}
                                style={styles.albumLink}
                                onPress={() => openAlbum(event)}>
                                <Text style={styles.albumText}>Voir l’album du moment</Text>
                              </TouchableOpacity>
                            )}
                            </View>
                          ))}
                        </View>
                      ))
                    )}
                  </View>
                ) : null}
              </View>
            ))}
            {emptyHub && !activeAgendaFilterCount ? (
              <View style={styles.emptyHub}>
                <AgendaEmptyIllustration />
                <Text style={styles.emptyTitle}>Aucune activité</Text>
                <Text style={styles.emptySubtitle}>
                  Elles apparaîtront ici dès que tu notes un moment, ou que tu y participes.
                </Text>
                <TouchableOpacity
                  style={styles.cta}
                  onPress={() => router.push('/(tabs)/map' as any)}
                  accessibilityRole="button"
                  accessibilityLabel="Découvrir les activités"
                >
                  <Text style={styles.ctaText}>Découvrir les activités</Text>
                </TouchableOpacity>
                {features.eventCreate ? (
                  <TouchableOpacity
                    style={styles.secondaryCta}
                    onPress={handleCreate}
                    accessibilityRole="button"
                    accessibilityLabel="Créer une activité"
                  >
                    <Text style={styles.secondaryCtaText}>Créer une activité</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}
            </ScrollView>
            </GestureDetector>
          </View>
        )}
      </View>
      <MapFiltersSheet context="agenda" visible={filtersOpen} value={agendaFilters}
        onClose={() => setFiltersOpen(false)} onApply={next => { setAgendaFilters(next); setMapPreviewEvent(null); }} />
      {!likedModalOpen && undo && <View style={styles.undoOverlay}>{undo}</View>}
      <AgendaLikedRangeModal
        undo={undo}
        visible={likedModalOpen}
        start={rangeStart}
        end={rangeEnd}
        events={likedRangeEvents}
        statsByEventId={statsByEventId}
        likedIds={heartedIds}
        pendingIds={pendingHeartIds}
        onClose={() => setLikedModalOpen(false)}
        onOpen={(event) => {
          setLikedModalOpen(false);
          openEvent(event);
        }}
        onRemove={handleRemoveHeart}
        onSwipeStart={handleSwipeStart}
        onToggleHeart={handleToggleHeart}
        onShare={handleShareEvent}
      />
      <NavigationOptionsSheet event={navEvent} visible={!!navEvent} onClose={() => setNavEvent(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  undoOverlay: { position: 'absolute', bottom: CONTRIBUTION_FAB_STACK_SPACE, left: 0, right: 0 },
  undo: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, paddingLeft: 16,
    backgroundColor: colors.brand.surfaceMuted, borderRadius: 16, borderWidth: 1, borderColor: colors.brand.secondary },
  undoText: { ...typography.bodySmall, color: colors.brand.ink, flex: 1 },
  undoButton: { minHeight: 48, paddingHorizontal: 14, justifyContent: 'center' },
  undoLabel: { ...typography.label, color: colors.brand.ink },
  albumLink: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  albumText: { color: colors.brand.secondary, fontWeight: '600' },
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...typography.h4,
    flex: 1,
    textAlign: 'center',
    color: colors.brand.text,
    fontWeight: '800',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.surface,
    borderWidth: 1,
    borderColor: 'rgba(26, 51, 41, 0.10)',
  },
  filterButton: {
    minWidth: 44, minHeight: 44, paddingHorizontal: 10, borderRadius: 22,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4,
    backgroundColor: colors.brand.surface, borderWidth: 1, borderColor: colors.brand.line,
  },
  filterButtonActive: { backgroundColor: colors.brand.surfaceMuted, borderColor: colors.brand.secondary },
  filterCount: { ...typography.caption, color: colors.brand.text, fontWeight: '700' },
  iconButtonGhost: {
    width: 40,
    height: 40,
  },
  agendaBody: {
    flex: 1,
  },
  calendarToggle: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: spacing.sm,
  },
  calendarToggleLabel: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    fontWeight: '700',
  },
  agendaScroll: {
    flex: 1,
  },
  listContent: {
    paddingBottom: spacing.xxxl + CONTRIBUTION_FAB_STACK_SPACE,
    gap: spacing.md,
  },
  bucketDetail: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  dayGroup: {
    gap: 0,
  },
  dayLabel: {
    ...typography.bodySmall,
    fontWeight: '700',
    color: colors.brand.text,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
    textTransform: 'capitalize',
  },
  emptyHub: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  emptyTitle: {
    ...typography.h4,
    color: colors.brand.text,
    textAlign: 'center',
  },
  emptySubtitle: {
    ...typography.bodySmall,
    color: colors.brand.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: spacing.md,
  },
  cta: {
    marginTop: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.full,
    backgroundColor: colors.brand.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    ...typography.bodySmall,
    color: colors.brand.onAccent,
    fontWeight: '800',
  },
  secondaryCta: {
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
  },
  secondaryCtaText: {
    ...typography.bodySmall,
    color: colors.brand.secondary,
    fontWeight: '700',
  },
  mapToggleRow: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    backgroundColor: colors.brand.surfaceMuted,
    borderRadius: borderRadius.full,
    padding: 2,
    gap: 2,
  },
  mapToggle: {
    paddingHorizontal: spacing.md,
    height: 32,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapToggleActive: {
    backgroundColor: colors.brand.secondary,
  },
  mapToggleText: {
    ...typography.caption,
    color: colors.brand.secondary,
    fontWeight: '700',
  },
  mapToggleTextActive: {
    color: colors.brand.onAccent,
  },
  mapWrap: {
    minHeight: 360,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.brand.line,
  },
  memberBody: {
    flex: 1,
    gap: 2,
  },
  memberName: {
    ...typography.body,
    color: colors.brand.text,
    fontWeight: '700',
  },
  memberMeta: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
});
