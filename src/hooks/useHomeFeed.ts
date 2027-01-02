import { useHiddenEvents } from '@/store/hiddenEventsStore';
import { visibleEvents } from '@/utils/hidden-events';
import { filtersForCustomDateRange } from '@/utils/search-temporal-choice';
import type { Notebook } from '@/utils/territory-activity';
import { useLocalPreference } from './useLocalPreference';
import { defaultPlace, parseHomePlace, explorationWidgets, homeSources, type Widget } from '@/utils/home-preferences';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect, useIsFocused, useNavigation } from '@react-navigation/native';
import { features } from '@/config/features';
import { DISCOVERY_DEFAULT_RADIUS_KM, DISCOVERY_MIN_RADIUS_KM, HOME_NEARBY_MAX_RADIUS_KM } from '@/constants/filters';
import { useGpsCity, useHomeResidence } from './useHomeLocality';
import { useAuth, useLocation } from '@/hooks';
import { AgendaService } from '@/services/agenda.service';
import { EventsService } from '@/services/events.service';
import { PreferencesService } from '@/services/preferences.service';
import { NotificationsService } from '@/services/notifications.service';
import { AnalyticsService } from '@/services/analytics.service';
import { useDiscoveryFiltersStore, useMapTransferStore } from '@/store';
import { useTerritoryPinStore } from '@/store/territoryPinStore';
import { useDiscoverySnapshotStore } from '@/store/discoverySnapshotStore';
import { useEventPreviewStore } from '@/store/eventPreviewStore';
import { useTaxonomyStore } from '@/store/taxonomyStore';
import type { EventWithCreator } from '@/types/database';
import { recentAgendaMoment, toLocalDateKey } from '@/utils/agenda';
import { isCacheFresh, TERRITORY_CACHE_TTL } from '@/utils/territory-cache';
import { homeReasonCode } from '@/utils/analytics-events';
import { listMapViewportForMap } from '@/utils/bbox-event-fetch';
import { bumpCoverPrefetchGeneration } from '@/utils/cover-prefetch-queue';
import { formatDistanceLabel } from '@/utils/event-card-display';
import { ensureEventHearted, removeEventHeart } from '@/utils/event-heart';
import { filterEvents } from '@/utils/filter-events';
import {
  alternativeHomeSlot, buildHomeHero, countHomeSlotEvents, defaultHomeTimeSlot, filtersForHomeTimeSlot,
  hasSaturdayPlan, homeDistanceKm, homeEventReason, isHomeEventEligible,
  nextHomeTimeSlot, rankHomeEvents, selectLocalPulse, selectNextAgendaEvent,
  uniqueHomeEvents, type HomeTimeSlot,
} from '@/utils/home-feed';
import { eventMatchesDatePreset } from '@/utils/event-date-windows';
import { prefetchEventMedia } from '@/utils/prefetch-event-media';
import { getBoundsFromRadiusKm } from '@/utils/search-helpers';
import { nextTerritoryRadius, resolveTerritoryContext, territoryZoneLabel } from '@/utils/territory-activity';
import type { DatePreset } from '@/constants/filters';

const HOME_POOL_LIMIT = 120;
const EMPTY_CONTENT = { categories: [], subcategories: [], tags: [], query: '', duration: [] };
type Center = { latitude: number; longitude: number };
type Pool = { key: string; events: EventWithCreator[]; complete: boolean; fetchedAt: number };
const zoneKey = (center: Center | null, radius: number) => center
  ? `${center.latitude.toFixed(3)}:${center.longitude.toFixed(3)}:${radius}` : '';
const readSnapshot = (): Pool => {
  const snapshot = useDiscoverySnapshotStore.getState().home;
  return {
    key: zoneKey(snapshot?.center ?? null, snapshot?.radiusKm ?? DISCOVERY_DEFAULT_RADIUS_KM),
    events: snapshot ? useEventPreviewStore.getState().getCachedEvents(snapshot.eventIds) : [],
    complete: false, fetchedAt: 0,
  };
};

export function useHomeFeed(configured: Widget[], book: Notebook | null) {
  const { ids: hiddenIds } = useHiddenEvents();
  const [now, setNow] = useState(() => new Date());
  const dayKey = toLocalDateKey(now);
  const previewDay = book && book.day > dayKey ? book.day : undefined;
  const order = explorationWidgets(configured, !!previewDay);
  const sources = homeSources(order, !!previewDay);
  const { pool: needsPool, agenda: needsAgenda, radar, themes: needsThemes } = sources;
  const needsHearts = radar || order.includes('publications');
  const privateKey = [needsAgenda, needsHearts, needsThemes].join(':');
  const router = useRouter();
  const navigation = useNavigation();
  const { profile } = useAuth();
  const { currentLocation: fix, permissionGranted, isLoading: locationLoading, error: locationError, requestPermission, refreshLocation } = useLocation();
  const currentLocation = permissionGranted ? fix : null;
  const [savedPlace, setHomePlace, ready] = useLocalPreference(
    'home-place-v1-' + (profile?.id || 'guest'), defaultPlace, parseHomePlace,
  );
  const place = book ?? savedPlace;
  const hydrated = useDiscoverySnapshotStore(state => state.hydrated) && ready;
  const taxonomy = useTaxonomyStore(state => state.categoriesMap);
  const [slot, setSlot] = useState<HomeTimeSlot>(() => defaultHomeTimeSlot());
  const [pool, setPool] = useState<Pool>(readSnapshot);
  const poolRef = useRef(pool); poolRef.current = pool;
  const [poolLoading, setPoolLoading] = useState(false);
  const [poolError, setPoolError] = useState<string | null>(null);
  const [privateData, setPrivateData] = useState<{ userId: string; agenda: EventWithCreator[]; interestedIds: string[]; themes: string[]; agendaLoaded: boolean }>({ userId: '', agenda: [], interestedIds: [], themes: [], agendaLoaded: false });
  const [notificationData, setNotificationData] = useState({ userId: '', count: 0 });
  const [refreshing, setRefreshing] = useState(false);
  const [guestGate, setGuestGate] = useState<string | null>(null);
  const [pendingHearts, setPendingHearts] = useState<ReadonlySet<string>>(new Set());
  const pendingRef = useRef(new Set<string>());
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const userId = profile?.id ?? '';
  const userRef = useRef(userId); userRef.current = userId;
  const privateRequest = useRef(0);
  const agendaMutation = useRef(0);
  const requestRef = useRef(0);
  const inFlight = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const defaultSlotChosen = useRef(false);
  const manualSlot = useRef(false);
  useEffect(() => {
    manualSlot.current = false;
    defaultSlotChosen.current = false;
  }, [book?.center]);

  const profileCity = profile?.city?.trim() || '';
  const { center: residence, pending: residencePending } = useHomeResidence(ready && !place.center && !currentLocation && !locationLoading, userId, profileCity);
  const gpsLatitude = currentLocation?.coords.latitude;
  const gpsLongitude = currentLocation?.coords.longitude;
  const territory = useMemo(() => resolveTerritoryContext({
    manual: place.center ?? null,
    gps: gpsLatitude != null && gpsLongitude != null ? { latitude: gpsLatitude, longitude: gpsLongitude } : null,
    residence,
    radiusKm: place.radiusKm ?? DISCOVERY_DEFAULT_RADIUS_KM,
  }), [gpsLatitude, gpsLongitude, place.center, place.radiusKm, residence]);
  const browseCenter = ready ? territory.center : null;
  const gpsCity = useGpsCity(territory.source === 'gps' ? browseCenter : null);
  const zoneLabel = territoryZoneLabel(territory.source, place.label, gpsCity, profileCity);
  const baseRadius = Math.min(HOME_NEARBY_MAX_RADIUS_KM, territory.radiusKm);
  const baseKey = [userId, zoneKey(browseCenter, baseRadius)].join('|');
  const [expansion, setExpansion] = useState<{ key: string; radius: number }>();
  const expanded = expansion?.key === baseKey;
  const browseRadiusKm = expanded ? expansion.radius : baseRadius;
  useEffect(() => { setExpansion(undefined); }, [baseKey]);
  // An in-flight exploration request must never replace the normal home snapshot.
  const key = (book ? 'explore:' + book.day + ':' : '') + zoneKey(browseCenter, browseRadiusKm);
  const currentKey = useRef(key); currentKey.current = key;
  useEffect(() => {
    bumpCoverPrefetchGeneration();
  }, [key]);
  const poolEvents = useMemo(() => needsPool && pool.key === key ? pool.events.filter(event => !hiddenIds.has(event.id) && isHomeEventEligible(event, now)) : [], [key, now, pool, needsPool, hiddenIds]);
  const complete = pool.key === key && pool.complete;

  useEffect(() => {
    if (!hydrated || poolRef.current.fetchedAt) return;
    const restored = readSnapshot();
    if (restored.events.length) setPool(restored);
  }, [hydrated]);

  const loadPool = useCallback((force = false): Promise<void> => {
    if (!needsPool || !browseCenter || !hydrated) return Promise.resolve();
    if (inFlight.current?.key === key) return inFlight.current.promise;
    if (!force && poolRef.current.key === key && isCacheFresh(poolRef.current.fetchedAt, Date.now(), TERRITORY_CACHE_TTL.poolMs)) return Promise.resolve();
    const request = ++requestRef.current;
    setPoolLoading(true); setPoolError(null);
    const promise = (async () => {
      try {
        const bounds = getBoundsFromRadiusKm(browseCenter.latitude, browseCenter.longitude, browseRadiusKm);
        const viewport = await listMapViewportForMap({ ...bounds, limit: HOME_POOL_LIMIT }, 'current');
        if (!mounted.current || request !== requestRef.current || currentKey.current !== key) return;
        const events = uniqueHomeEvents(filterEvents(viewport.events || [], {
          centerLat: browseCenter.latitude, centerLon: browseCenter.longitude, radiusKm: browseRadiusKm, includePast: false,
        })).filter(event => isHomeEventEligible(event, new Date()));
        useEventPreviewStore.getState().rememberEvents(events);
        if (!book && !expanded) useDiscoverySnapshotStore.getState().setHomeSnapshot({ queryKey: `contextual:${key}`, center: browseCenter, radiusKm: browseRadiusKm, eventIds: events.map(event => event.id), storedAt: Date.now() });
        setPool({ key, events, complete: viewport.events.length < HOME_POOL_LIMIT, fetchedAt: Date.now() });
      } catch {
        if (mounted.current && request === requestRef.current && currentKey.current === key) setPoolError('La mise à jour est indisponible. Tu peux réessayer.');
      } finally {
        if (request === requestRef.current) {
          inFlight.current = null;
          if (mounted.current) setPoolLoading(false);
        }
      }
    })();
    inFlight.current = { key, promise };
    return promise;
  }, [browseCenter, browseRadiusKm, expanded, hydrated, key, needsPool, book]);

  useEffect(() => { void loadPool(); }, [loadPool, dayKey]);

  const privateAt = useRef<{ userId: string; privateKey: string; at: number } | null>(null);
  const loadPrivate = useCallback(async (force = false) => {
    if (!userId) return;
    if (!force && privateAt.current?.userId === userId && privateAt.current.privateKey === privateKey && isCacheFresh(privateAt.current.at, Date.now(), TERRITORY_CACHE_TTL.privateMs)) return;
    const request = ++privateRequest.current;
    const mutation = agendaMutation.current;
    const stillCurrent = () => mounted.current && userRef.current === userId && request === privateRequest.current;
    // Optional sources fail independently; none gates the public feed.
    const results = await Promise.allSettled([
      (async () => {
        if (!needsAgenda && !needsHearts) return;
        const [interested, participating] = await Promise.all([
          AgendaService.listInterestedEventIds(userId),
          needsAgenda && features.checkin ? AgendaService.listParticipatingEventIds(userId) : Promise.resolve([]),
        ]);
        const ids = [...new Set([...interested, ...participating])];
        const events = needsAgenda ? await AgendaService.getEventsByIds(ids) : [];
        if (stillCurrent() && mutation === agendaMutation.current) setPrivateData(previous => ({ userId, themes: previous.userId === userId ? previous.themes : [], agenda: events, interestedIds: interested, agendaLoaded: true }));
      })(),
      needsThemes && PreferencesService.getMine(userId).then(preferences => {
        if (stillCurrent() && mutation === agendaMutation.current) setPrivateData(previous => ({ userId, agenda: previous.userId === userId ? previous.agenda : [], interestedIds: previous.userId === userId ? previous.interestedIds : [], agendaLoaded: previous.userId === userId && previous.agendaLoaded, themes: preferences.preferred_category_slugs }));
      }),
      NotificationsService.getUnreadCount().then(count => { if (stillCurrent()) setNotificationData({ userId, count }); }),
    ]);
    if (
      mounted.current
      && userRef.current === userId
      && request === privateRequest.current
      && results.every((result) => result.status === 'fulfilled')
    ) {
      privateAt.current = { userId, privateKey, at: Date.now() };
    }
  }, [userId, needsAgenda, needsHearts, needsThemes, privateKey]);

  const loadPoolOnFocus = useRef(loadPool);
  loadPoolOnFocus.current = loadPool;
  useFocusEffect(useCallback(() => {
    const tick = () => setNow(new Date()); tick();
    void loadPoolOnFocus.current(); void loadPrivate();
    const timer = setInterval(tick, 60_000);
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') { tick(); void loadPoolOnFocus.current(); void loadPrivate(); }
    });
    return () => { clearInterval(timer); listener.remove(); };
  }, [loadPrivate]));

  const agendaEvents = useMemo(() => privateData.userId === userId && userId ? privateData.agenda : [], [privateData, userId]);
  const categorySlugs = useMemo(() => Object.fromEntries(Object.entries(taxonomy).map(([id, category]) => [id, category.slug])), [taxonomy]);
  const recentMoment = useMemo(() => {
    if (!needsAgenda || book || privateData.userId !== userId || !privateData.agendaLoaded) return null;
    const favorites = new Set(privateData.interestedIds);
    return recentAgendaMoment(agendaEvents.filter(event => favorites.has(event.id)), now, hiddenIds);
  }, [needsAgenda, book, privateData, userId, agendaEvents, now, hiddenIds]);
  const nextEvent = useMemo(() => needsAgenda ? selectNextAgendaEvent(visibleEvents(agendaEvents, hiddenIds), now) : null, [agendaEvents, now, needsAgenda, hiddenIds]);
  const rankContext = useMemo(() => ({ now, slot, center: browseCenter, preferredCategorySlugs: privateData.userId === userId && userId ? privateData.themes : [], categorySlugs }), [now, slot, browseCenter, privateData, userId, categorySlugs]);
  const rankedEvents = useMemo(() => rankHomeEvents(poolEvents, { ...rankContext, excludeIds: nextEvent ? [nextEvent.id] : [] }), [poolEvents, rankContext, nextEvent]);
  const slotCount = useMemo(() => countHomeSlotEvents(poolEvents, slot, now), [poolEvents, slot, now]);
  const alternative = !slotCount ? alternativeHomeSlot(poolEvents, slot, now, nextEvent?.id) : null;
  const [wider, setWider] = useState<{ key: string; radius: number; count: string }>();
  const probeRadius = nextTerritoryRadius(browseRadiusKm);
  const probeKey = needsPool && radar && !alternative && !slotCount && !poolError && !poolLoading &&
    pool.key === key && pool.fetchedAt && probeRadius && probeRadius <= HOME_NEARBY_MAX_RADIUS_KM
    ? [key, pool.fetchedAt, slot, nextEvent?.id, userId].join('|') : '';
  const lat = browseCenter?.latitude;
  const lon = browseCenter?.longitude;
  useEffect(() => {
    if (!probeKey || !probeRadius || lat == null || lon == null) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      const bounds = getBoundsFromRadiusKm(lat, lon, probeRadius);
      void listMapViewportForMap({ ...bounds, limit: HOME_POOL_LIMIT }, 'current').then(viewport => {
        if (cancelled) return;
        const at = new Date();
        const candidates = filterEvents(viewport.events, {
          centerLat: lat, centerLon: lon, radiusKm: probeRadius, includePast: false,
        }).filter(event => !hiddenIds.has(event.id) && event.id !== nextEvent?.id && isHomeEventEligible(event, at));
        const count = countHomeSlotEvents(candidates, slot, at);
        setWider(count ? { key: probeKey, radius: probeRadius,
          count: String(count) + (viewport.events.length >= HOME_POOL_LIMIT ? '+' : '') } : undefined);
      }).catch(() => { if (!cancelled) setWider(undefined); });
    }, 350);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [lat, lon, nextEvent?.id, probeKey, probeRadius, slot, hiddenIds]);
  const pulse = useMemo(() => selectLocalPulse(poolEvents, rankContext), [poolEvents, rankContext]);

  useEffect(() => {
    if (!needsPool || (!poolEvents.length && !pool.fetchedAt) || pool.key !== key || defaultSlotChosen.current || manualSlot.current) return;
    defaultSlotChosen.current = true;
    const preferred = defaultHomeTimeSlot(now);
    const useful = [preferred, 'now', 'tonight', 'tomorrow', 'weekend'] as HomeTimeSlot[];
    setSlot(useful.find(option => countHomeSlotEvents(poolEvents, option, now) > 0) ?? preferred);
  }, [needsPool, pool.fetchedAt, pool.key, key, now, poolEvents]);

  const todayCount = poolEvents.filter(event => eventMatchesDatePreset(event, 'today', now)).length;
  const hero = buildHomeHero({ now, nearbyCount: poolEvents.length, todayCount, complete, isAuthenticated: Boolean(userId && privateData.userId === userId && privateData.agendaLoaded), hasSaturdayPlan: hasSaturdayPlan(agendaEvents, now) });
  const distanceLabelFor = useCallback((event: EventWithCreator) => {
    if (!browseCenter || !Number.isFinite(event.latitude) || !Number.isFinite(event.longitude)) return null;
    return formatDistanceLabel(homeDistanceKm(browseCenter.latitude, browseCenter.longitude, event.latitude, event.longitude));
  }, [browseCenter]);
  const reasonFor = useCallback((event: EventWithCreator) => homeEventReason(event, rankContext), [rankContext]);
  const homeFocused = useIsFocused();
  const homeViewSignature = useRef('');
  useEffect(() => {
    if (!radar || !homeFocused || !pool.fetchedAt) return;
    const withReason = rankedEvents.filter((event) => homeEventReason(event, rankContext)).length;
    const signature = `${slot}:${rankedEvents.length}:${withReason}`;
    if (homeViewSignature.current === signature) return;
    homeViewSignature.current = signature;
    AnalyticsService.track('home_viewed', {
      slot,
      card_count: rankedEvents.length,
      cards_with_reason: withReason,
    });
  }, [radar, homeFocused, pool.fetchedAt, rankContext, rankedEvents, slot]);
  const isHearted = useCallback((id: string) => Boolean(userId && privateData.userId === userId && privateData.interestedIds.includes(id)), [privateData, userId]);

  const openEvent = useCallback((event: EventWithCreator) => {
    const position = rankedEvents.findIndex((card) => card.id === event.id);
    AnalyticsService.track('home_card_tapped', {
      position: position >= 0 ? position + 1 : 0,
      reason: homeReasonCode(reasonFor(event)),
    });
    useEventPreviewStore.getState().prepareEventDetail(event); prefetchEventMedia(event, { priority: 'visible' });
    router.push(`/map-event/${event.id}?origin=home-list` as never);
  }, [rankedEvents, reasonFor, router]);
  useEffect(() => {
    const visible = [...(radar ? rankedEvents : []), ...(nextEvent ? [nextEvent] : [])];
    useEventPreviewStore.getState().pinVisibleEvents('home', visible.map(event => event.id));
    visible.forEach(event => prefetchEventMedia(event, { priority: 'visible' }));
  }, [rankedEvents, nextEvent, radar]);

  const readLiveHomeZone = useCallback(() => ({
    center: browseCenter, radiusKm: browseRadiusKm, label: zoneLabel,
  }), [browseCenter, browseRadiusKm, zoneLabel]);
  const publishHomeMapTransfer = useCallback((center: Center | null, radiusKm: number, view: 'list' | 'map' = 'map') => {
    useMapTransferStore.getState().setHomeTransfer(
      center
        ? { latitude: center.latitude, longitude: center.longitude, radiusKm }
        : null, view
    );
  }, []);
  const applySlotToMap = useCallback((target: HomeTimeSlot, options?: {
    placeCenter?: Center;
    label?: string;
  }) => {
    const temporal = previewDay
      ? filtersForCustomDateRange({ startDate: previewDay, endDate: previewDay })
      : filtersForHomeTimeSlot(target);
    const live = readLiveHomeZone();
    const center = options?.placeCenter ?? live.center;
    useDiscoveryFiltersStore.getState().applySearchCriteria({
      when: temporal.when, content: { ...EMPTY_CONTENT },
      place: { center, radiusKm: live.radiusKm, label: options?.label || live.label },
    }, { status: temporal.status, applied: true, fromHome: true });
    // A Home search without explicit IDs is scoped to the requested circle.
    useTerritoryPinStore.getState().arm([], useDiscoveryFiltersStore.getState().searchRevision);
    publishHomeMapTransfer(center, live.radiusKm);
    router.push({ pathname: '/(tabs)/map', params: { focus: '' } } as never);
  }, [previewDay, publishHomeMapTransfer, readLiveHomeZone, router]);
  const openPublications = () => {
    const live = readLiveHomeZone();
    if (!live.center) return;
    const search = useDiscoveryFiltersStore.getState();
    search.applySearchCriteria({ when: {}, content: { ...EMPTY_CONTENT }, place: live },
      { status: 'all', applied: true, fromHome: true });
    search.setSort('map', 'created', 'desc');
    useTerritoryPinStore.getState().arm([], useDiscoveryFiltersStore.getState().searchRevision);
    publishHomeMapTransfer(live.center, live.radiusKm, 'list');
    router.push({ pathname: '/(tabs)/map', params: { focus: '' } } as never);
  };
  const selectionRequest = useRef(0);
  const openExactEvents = useCallback((ids: string[], preset: DatePreset | null) => {
    if (!ids.length || !browseCenter) return;
    const request = ++selectionRequest.current;
    const requestedUser = userRef.current;
    void EventsService.getEventsByIds(ids).then((events) => {
      if (request !== selectionRequest.current || !mounted.current || requestedUser !== userRef.current || currentKey.current !== key || !navigation.isFocused()) return;
      const byId = new Map(events.filter(event => !event.cancelled_at && event.status === 'published').map((event) => [event.id, event]));
      const ordered = ids.map((id) => byId.get(id)).filter((event): event is NonNullable<typeof event> => Boolean(event));
      if (!ordered.length) {
        Alert.alert('Liste indisponible', 'Réessaie dans un instant.');
        return;
      }
      const live = readLiveHomeZone();
      if (!live.center) {
        Alert.alert('Liste indisponible', 'Réessaie dans un instant.');
        return;
      }
      useEventPreviewStore.getState().rememberEvents(ordered);
      useDiscoveryFiltersStore.getState().applySearchCriteria({
        when: previewDay ? filtersForCustomDateRange({ startDate: previewDay, endDate: previewDay }).when : preset ? { preset } : {},
        content: { ...EMPTY_CONTENT },
        place: { center: live.center, radiusKm: live.radiusKm, label: live.label },
      }, { status: 'all', applied: true, fromHome: true });
      const revision = useDiscoveryFiltersStore.getState().searchRevision;
      useTerritoryPinStore.getState().arm(ordered, revision);
      publishHomeMapTransfer(live.center, live.radiusKm, 'list');
      router.push({ pathname: '/(tabs)/map', params: { focus: '' } } as never);
    }).catch(() => {
      if (request !== selectionRequest.current || !navigation.isFocused()) return;
      Alert.alert('Liste indisponible', 'Réessaie dans un instant.');
    });
  }, [browseCenter, key, navigation, previewDay, publishHomeMapTransfer, readLiveHomeZone, router]);
  const openProposals = useCallback(() => {
    if (!userId) { setGuestGate('Créer vos propositions'); return; }
    router.push('/(tabs)/proposals' as never);
  }, [router, userId]);
  const openAgenda = useCallback(() => {
    router.push({ pathname: '/(tabs)/favorites', params: { day: nextEvent ? toLocalDateKey(new Date(nextEvent.starts_at)) : toLocalDateKey(now) } } as never);
  }, [nextEvent, now, router]);
  const toggleHeart = useCallback(async (event: EventWithCreator) => {
    if (!userId) { setGuestGate('Enregistrer un moment'); return; }
    if (pendingRef.current.has(event.id)) return;
    pendingRef.current.add(event.id); setPendingHearts(new Set(pendingRef.current));
    try {
      // Agenda membership belongs to this account; persisted global heart stores may be stale.
      const after = isHearted(event.id)
        ? await removeEventHeart(userId, event)
        : await ensureEventHearted(userId, event, { isLiked: false, isFavorite: false });
      if (!mounted.current || userRef.current !== userId) return;

      agendaMutation.current += 1;
      setPrivateData(previous => {
        const owned = previous.userId === userId ? previous : { userId, agenda: [], interestedIds: [], themes: [], agendaLoaded: false };
        const active = after.isLiked || after.isFavorite;
        return { ...owned,
          interestedIds: active ? [...new Set([...owned.interestedIds, event.id])] : owned.interestedIds.filter(id => id !== event.id),
          agenda: active ? uniqueHomeEvents([...owned.agenda, event]) : owned.agenda.filter(item => item.id !== event.id),
        };
      });
    } catch {
      if (mounted.current && userRef.current === userId) {
        await loadPrivate(true);
        Alert.alert('Enregistrement impossible', 'Réessaie dans un instant.');
      }
    } finally {
      pendingRef.current.delete(event.id);
      if (mounted.current) setPendingHearts(new Set(pendingRef.current));
    }
  }, [userId, isHearted, loadPrivate]);
  const refresh = useCallback(async () => {
    setRefreshing(true); setNow(new Date());
    try { await Promise.all([loadPool(true), loadPrivate(true)]); }
    finally { if (mounted.current) setRefreshing(false); }
  }, [loadPool, loadPrivate]);
  const protectedNavigate = (path: '/notifications' | '/(tabs)/profile') => {
    if (!userId) { setGuestGate('Votre espace'); return; }
    router.push(path as never);
  };
  return {
    hiddenIds, order, sources, previewDay, dayKey, profile, greeting: profile?.display_name?.trim() ? `Bonjour ${profile.display_name.trim().split(/\s+/)[0]}` : 'Bonjour',
    territorySource: territory.source,
    snappedCenter: ready ? territory.snapped : null,
    territoryCellKey: territory.cellKey,
    deviceLocated: Boolean(currentLocation),
    showLumia: features.lumiaChat, unreadNotifications: notificationData.userId === userId ? notificationData.count : 0,
    setHomePlace, openProfile: () => protectedNavigate('/(tabs)/profile'), openNotifications: () => protectedNavigate('/notifications'),
    openProposals,
    slot, setSlot: (value: HomeTimeSlot) => { manualSlot.current = true; setSlot(value); },
    alternative, wider: wider?.key === probeKey ? wider : undefined,
    expanded, expand: (radius: number) => setExpansion({ key: baseKey, radius }),
    restoreRadius: () => setExpansion(undefined),
    rankedEvents, slotCount, complete, hero, pulse, nextEvent, recentMoment, reasonFor, pendingHearts,
    startupReady: hydrated && !residencePending && (browseCenter
      ? !needsPool || !!poolError || (pool.key === key && (pool.fetchedAt > 0 || poolEvents.length > 0))
      : !locationLoading),
    poolLoading: poolLoading || !hydrated, poolError, poolEvents, refreshing, browseCenter, browseRadiusKm, locationLoading, locationError, requestPermission,
    zoneLabel,
    canWiden: browseRadiusKm < HOME_NEARBY_MAX_RADIUS_KM,
    setBrowseRadius: (radiusKm: number) => setHomePlace({ ...place,
      radiusKm: Math.min(HOME_NEARBY_MAX_RADIUS_KM, Math.max(DISCOVERY_MIN_RADIUS_KM, radiusKm)),
    }),
    distanceLabelFor, isHearted, openEvent,
    openTerritoryGem: (event: EventWithCreator) => {
      AnalyticsService.track('daily_gem_opened', { event_id: event.id });
      useEventPreviewStore.getState().prepareEventDetail(event);
      prefetchEventMedia(event, { priority: 'visible' });
      router.push(`/map-event/${event.id}?origin=home-list` as never);
    },
    now, applySlotToMap,
    openMapForSlot: () => applySlotToMap(slot),
    openPulse: () => {
      if (pulse) applySlotToMap(pulse.slot, { placeCenter: pulse.center, label: pulse.city });
    },
    openAgenda, toggleHeart, widen: () => setHomePlace({ ...place, radiusKm: Math.min(browseRadiusKm + 20, HOME_NEARBY_MAX_RADIUS_KM) }),
    showNextDays: () => { manualSlot.current = true; setSlot(nextHomeTimeSlot(slot) ?? 'tomorrow'); },
    refresh, openExactEvents, openPublications, useMyPosition: () => {
      setExpansion(undefined);
      setHomePlace({ center: null, radiusKm: baseRadius });
      if (currentLocation) void refreshLocation();
    }, guestGateOpen: Boolean(guestGate), guestGateTitle: guestGate ?? '', closeGuestGate: () => setGuestGate(null), retry: () => void loadPool(true),
  };
}
