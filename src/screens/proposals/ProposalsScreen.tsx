import { formatProposalCustomDateLabel } from './proposal-filtering';
import { rememberAgendaIntent } from '@/services/agenda-intent';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import {
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  WandSparkles,
} from 'lucide-react-native';
import { DateIcon, HeartIcon, LocationIcon } from '@/components/ui/ActionIcons';
import { AppBackground } from '@/components/ui';
import { GuestGateModal } from '@/components/auth/GuestGateModal';
import { useAuth, useLocation } from '@/hooks';
import { useFavoritesStore } from '@/store/favoritesStore';
import { useLikesStore } from '@/store/likesStore';
import { useProposalsStore } from '@/store/proposalsStore';
import { useEventPreviewStore } from '@/store/eventPreviewStore';
import { useTaxonomyStore } from '@/store/taxonomyStore';
import { prefetchEventMedia } from '@/utils/prefetch-event-media';
import type { EventWithCreator } from '@/types/database';
import { borderRadius, colors, spacing, typography } from '@/constants/theme';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { getEventImageUrls, getHumanizedDate } from '@/utils/event-card-display';
import {
  ensureEventHearted,
  removeEventHeart,
  toggleEventHeart,
} from '@/utils/event-heart';
import { haptics } from '@/utils/haptics';
import { fetchProposalPool, waitForProposalCoverPrefetch } from './proposal-pool';
import { HideMomentProvider } from '@/components/search/HideMoment';
import { useHiddenEvents } from '@/store/hiddenEventsStore';
import { ProposalSwipeDeck } from './ProposalSwipeDeck';
import { useHomeResidence } from '@/hooks/useHomeLocality';
import { PreferencesService } from '@/services/preferences.service';
import { getProposalCategoryLabel } from './proposal-category-display';
import { Button } from '@/components/ui/Button';
import { BrandMark } from '@/components/ui/BrandMark';
import { DATE_OPTIONS, ProposalWizard } from './ProposalWizard';
import { ProposalHistory } from './ProposalHistory';
import { ProposalSessionEntry } from './ProposalSessionEntry';
import { getSessionCreatedHeartEvents } from './proposal-session-history';
import type { ProposalDecision, ProposalPreferences } from './proposal.types';

const MIN_LOADING_TRANSITION_MS = 550;

export default function ProposalsScreen() {
  const router = useRouter();
  const { profile, user, session } = useAuth();
  const {
    currentLocation: fix,
    permissionGranted,
    isLoading: locationLoading,
    requestPermission,
  } = useLocation();
  const currentLocation = permissionGranted ? fix : null;
  const taxonomyPending = useTaxonomyStore(state => !state.loaded && !state.loadError);
  const categories = useTaxonomyStore((state) => state.categories);
  const loadTaxonomy = useTaxonomyStore((state) => state.load);
  const hidden = useHiddenEvents();
  const likedEventIds = useLikesStore((state) => state.likedEventIds);
  const favoriteEvents = useFavoritesStore((state) => state.favorites);

  const digestId = useProposalsStore((state) => state.digestId);
  const phase = useProposalsStore((state) => state.phase);
  const hasHydrated = useProposalsStore((state) => state.hasHydrated);
  const wizardStep = useProposalsStore((state) => state.wizardStep);
  const preferences = useProposalsStore((state) => state.preferences);
  const pool = useProposalsStore((state) => state.pool);
  const currentIndex = useProposalsStore((state) => state.currentIndex);
  const likedEvents = useProposalsStore((state) => state.likedEvents);
  const sessions = useProposalsStore((state) => state.sessions);
  const activeSessionId = useProposalsStore((state) => state.activeSessionId);
  const selectedSessionId = useProposalsStore((state) => state.selectedSessionId);
  const setWizardStep = useProposalsStore((state) => state.setWizardStep);
  const toggleCategory = useProposalsStore((state) => state.toggleCategory);
  const setCategories = useProposalsStore((state) => state.setCategories);
  const setRadius = useProposalsStore((state) => state.setRadius);
  const setAnchor = useProposalsStore((state) => state.setAnchor);
  const setDateWindow = useProposalsStore((state) => state.setDateWindow);
  const setCustomDateRange = useProposalsStore((state) => state.setCustomDateRange);
  const beginLoading = useProposalsStore((state) => state.beginLoading);
  const setPool = useProposalsStore((state) => state.setPool);
  const applyDecision = useProposalsStore((state) => state.applyDecision);
  const reviseDecision = useProposalsStore((state) => state.reviseDecision);
  const pauseSession = useProposalsStore((state) => state.pauseSession);
  const resumeSession = useProposalsStore((state) => state.resumeSession);
  const startNewSession = useProposalsStore((state) => state.startNewSession);
  const showEntry = useProposalsStore((state) => state.showEntry);
  const showHistory = useProposalsStore((state) => state.showHistory);
  const selectHistorySession = useProposalsStore((state) => state.selectHistorySession);
  const editPreferences = useProposalsStore((state) => state.editPreferences);
  const deleteSessions = useProposalsStore((state) => state.deleteSessions);

  const [wantsCurrentLocation, setWantsCurrentLocation] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [processingDecision, setProcessingDecision] = useState(false);
  const [guestGate, setGuestGate] = useState('');
  const [historyBusyEventId, setHistoryBusyEventId] = useState<string | null>(null);
  const [historyDeleteBusy, setHistoryDeleteBusy] = useState(false);
  const [cardRevision, setCardRevision] = useState(0);
  const [customizing, setCustomizing] = useState(false);
  const owner = session?.user?.id || user?.id || '';
  const city = profile?.id === owner ? profile.city?.trim() || '' : '';
  const quick = phase === 'wizard' && wizardStep === 0 && !customizing;
  const residence = useHomeResidence(quick && !preferences.anchor && !currentLocation, owner, city);
  const [themes, setThemes] = useState<{ owner: string; slugs: string[] }>();
  useEffect(() => {
    if (!quick || !owner) return;
    let active = true;
    void PreferencesService.getMine(owner).then(data => {
      if (active) setThemes({ owner, slugs: data.preferred_category_slugs });
    }).catch(() => { if (active) setThemes({ owner, slugs: [] }); });
    return () => { active = false; };
  }, [owner, quick]);
  useEffect(() => { setCustomizing(false); }, [owner]);
  const requestIdRef = useRef(0);

  useEffect(() => {
    void loadTaxonomy();
  }, [loadTaxonomy]);

  useEffect(() => {
    if (!currentLocation) return;
    if (!preferences.anchor || wantsCurrentLocation) {
      setAnchor({
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
        label: 'Ma position',
      });
      setWantsCurrentLocation(false);
    }
  }, [currentLocation, preferences.anchor, setAnchor, wantsCurrentLocation]);

  const categoryValues = useCallback((source: ProposalPreferences) => {
    const values = new Set<string>();
    source.categoryIds.forEach((id) => {
      values.add(id);
      const category = categories.find((item) => item.id === id);
      if (category?.slug) values.add(category.slug);
    });
    return Array.from(values);
  }, [categories]);

  const generatePool = useCallback(async (options?: { resetSession?: boolean }) => {
    const current = useProposalsStore.getState();
    if (!current.preferences.anchor) {
      setWizardStep(1);
      Alert.alert('Choisis un point de départ', 'Utilise ta position ou recherche une ville avant de continuer.');
      return;
    }

    const requestId = ++requestIdRef.current;
    const startedAt = Date.now();
    setLoadError(null);
    beginLoading(options);

    const exclusions = new Set(likedEventIds);
    hidden.ids.forEach((id) => exclusions.add(id));
    favoriteEvents.forEach((event) => exclusions.add(event.id));
    current.sessions.forEach((proposalSession) => {
      proposalSession.decisions.forEach((item) => exclusions.add(item.event.id));
    });
    if (!options?.resetSession) current.seenIds.forEach((id) => exclusions.add(id));

    try {
      const events = await fetchProposalPool({
        preferences: current.preferences,
        categoryValues: categoryValues(current.preferences),
        excludedIds: exclusions,
      });
      const remainingTransition = Math.max(0, MIN_LOADING_TRANSITION_MS - (Date.now() - startedAt));
      await Promise.all([
        remainingTransition > 0
          ? new Promise((resolve) => setTimeout(resolve, remainingTransition))
          : Promise.resolve(),
        waitForProposalCoverPrefetch(events),
      ]);
      if (requestId === requestIdRef.current) {
        useEventPreviewStore.getState().rememberEvents(events);
        useEventPreviewStore.getState().pinVisibleEvents(
          'proposals',
          events.map((event) => event.id),
        );
        setPool(events);
      }
    } catch (error) {
      console.warn('[Proposals] pool load failed', error);
      if (requestId === requestIdRef.current) {
        setLoadError('La recherche a rencontré un problème réseau. Tes critères sont conservés.');
        setPool([]);
      }
    }
  }, [beginLoading, categoryValues, favoriteEvents, hidden.ids, likedEventIds, setPool, setWizardStep]);

  const openEventDetails = useCallback(
    (eventId: string) => {
      const state = useProposalsStore.getState();
      const cached =
        state.pool.find((event) => event.id === eventId) ||
        likedEvents.find((event) => event.id === eventId) ||
        state.sessions
          .flatMap((session) => session.decisions.map((item) => item.event))
          .find((event) => event.id === eventId) ||
        useEventPreviewStore.getState().getCachedEvent(eventId);
      if (cached) {
        useEventPreviewStore.getState().prepareEventDetail(cached);
        prefetchEventMedia(cached);
      }
      router.push(`/events/${eventId}` as any);
    },
    [likedEvents, router],
  );

  const handleCurrentLocation = useCallback(() => {
    haptics.selection();
    if (currentLocation) {
      setAnchor({
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
        label: 'Ma position',
      });
      return;
    }
    setWantsCurrentLocation(true);
    void requestPermission();
  }, [currentLocation, requestPermission, setAnchor]);

  const handleDecision = useCallback(async (eventId: string, decision: ProposalDecision) => {
    const state = useProposalsStore.getState();
    const event = state.pool[state.currentIndex];
    if (!event || event.id !== eventId || state.phase !== 'deck' || processingDecision) return;

    if (decision === 'pass') {
      applyDecision(event, 'pass');
      return;
    }

    const userId = profile?.id || user?.id || session?.user?.id;
    if (!userId) {
      setCardRevision((value) => value + 1);
      setGuestGate('Enregistrer ce coup de cœur');
      return;
    }

    setProcessingDecision(true);
    try {
      const before = {
        isLiked: useLikesStore.getState().isLiked(event.id) || Boolean(event.is_liked),
        isFavorite: useFavoritesStore.getState().isFavorite(event.id) || Boolean(event.is_favorited),
      };
      await ensureEventHearted(userId, event, before);

      applyDecision(event, 'like', {
        heartCreatedBySession: !before.isLiked && !before.isFavorite,
      });
    } catch (error) {
      console.warn('[Proposals] heart failed', error);
      setCardRevision((value) => value + 1);
      Alert.alert(
        'Coup de cœur non enregistré',
        'Le like et le favori n’ont pas pu être enregistrés. La carte reste dans le deck.',
      );
    } finally {
      setProcessingDecision(false);
    }
  }, [applyDecision, processingDecision, profile?.id, session?.user?.id, user?.id]);

  // The deck can be resumed from storage or return from a detail page after a hide.
  useLayoutEffect(() => {
    if (!hasHydrated || phase !== 'deck' || processingDecision || !hidden.user) return;
    const state = useProposalsStore.getState();
    if (state.ownerUserId === hidden.user) state.removeHiddenFromDeck(hidden.ids);
  }, [hasHydrated, phase, pool, hidden.ids, hidden.user, processingDecision]);

  const currentEvent = pool[currentIndex];
  const nextEvent = pool[currentIndex + 1];

  const handleReviseDecision = useCallback(async (
    sessionId: string,
    eventId: string,
    nextDecision: ProposalDecision,
  ) => {
    const proposalSession = useProposalsStore.getState().sessions.find((item) => item.id === sessionId);
    const existing = proposalSession?.decisions.find((item) => item.event.id === eventId);
    if (!existing || existing.decision === nextDecision || historyBusyEventId) return;

    const userId = profile?.id || user?.id || session?.user?.id;
    if (!userId) {
      setGuestGate('Modifier ce choix');
      return;
    }

    setHistoryBusyEventId(eventId);
    try {
      const event = existing.event;
      const before = {
        isLiked: useLikesStore.getState().isLiked(event.id),
        isFavorite: useFavoritesStore.getState().isFavorite(event.id),
      };
      if (nextDecision === 'like') {
        await ensureEventHearted(userId, event, before);
      } else if (before.isLiked || before.isFavorite) {
        await toggleEventHeart(userId, event, before);
      }

      reviseDecision(sessionId, eventId, nextDecision, {
        heartCreatedBySession:
          nextDecision === 'like' && !before.isLiked && !before.isFavorite,
      });
      haptics.selection();
    } catch (error) {
      console.warn('[Proposals] history revision failed', error);
      Alert.alert('Choix non modifié', 'La synchronisation du cœur a échoué. Réessaie dans un instant.');
    } finally {
      setHistoryBusyEventId(null);
    }
  }, [historyBusyEventId, profile?.id, reviseDecision, session?.user?.id, user?.id]);

  const deleteProposalHistory = useCallback(async (
    sessionIds: string[],
    removeCreatedHearts: boolean,
  ) => {
    if (historyDeleteBusy) return;
    const targetIds = new Set(sessionIds);
    const targetSessions = useProposalsStore.getState().sessions.filter((item) =>
      targetIds.has(item.id),
    );
    if (targetSessions.length === 0) return;

    const userId = profile?.id || user?.id || session?.user?.id;
    if (removeCreatedHearts && !userId) {
      Alert.alert(
        'Connexion requise',
        'Reconnecte-toi pour retirer les coups de cœur liés à ces sessions.',
      );
      return;
    }

    setHistoryDeleteBusy(true);
    try {
      if (removeCreatedHearts && userId) {
        const events = getSessionCreatedHeartEvents(targetSessions);
        for (const event of events) {
          await removeEventHeart(userId, event);
        }
      }
      deleteSessions(sessionIds);
      haptics.selection();
    } catch (error) {
      console.warn('[Proposals] history deletion failed', error);
      Alert.alert(
        'Suppression incomplète',
        'Certains coups de cœur n’ont pas pu être retirés. L’historique a été conservé pour te permettre de réessayer.',
      );
    } finally {
      setHistoryDeleteBusy(false);
    }
  }, [deleteSessions, historyDeleteBusy, profile?.id, session?.user?.id, user?.id]);

  const confirmHistoryDeletion = useCallback((sessionIds: string[]) => {
    const count = sessionIds.length;
    Alert.alert(
      count > 1 ? 'Supprimer tout l’historique ?' : 'Supprimer cette session ?',
      'Tu peux conserver tes coups de cœur, ou retirer aussi ceux créés pendant ces sessions. Tes autres favoris resteront intacts.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Garder les favoris',
          onPress: () => void deleteProposalHistory(sessionIds, false),
        },
        {
          text: 'Retirer les favoris',
          style: 'destructive',
          onPress: () => void deleteProposalHistory(sessionIds, true),
        },
      ],
    );
  }, [deleteProposalHistory]);

  const anchor = preferences.anchor ?? (residence.center && city ? { ...residence.center, label: city } : null);
  const waitingThemes = Boolean(owner && !preferences.categoryIds.length && themes?.owner !== owner) || taxonomyPending;
  const picked = categories.filter(category => preferences.categoryIds.length
    ? preferences.categoryIds.includes(category.id)
    : themes?.owner === owner && themes.slugs.includes(category.slug));
  const prepare = (edit: boolean) => {
    const snapshot = useProposalsStore.getState();
    if (snapshot.phase !== 'wizard' || snapshot.ownerUserId !== (owner || null)) return;
    if (anchor) setAnchor(anchor);
    if (!preferences.categoryIds.length) setCategories(picked.map(item => item.id));
    if (edit || !anchor || (preferences.dateWindow === 'custom' && !preferences.customStartDate)) {
      setCustomizing(true);
      if (!anchor) setWizardStep(1);
      return;
    }
    void generatePool({ resetSession: true });
  };

  if (!hasHydrated || (phase === 'deck' && hidden.user && !hidden.loaded)) {
    return (
      <GestureHandlerRootView style={styles.root}>
        <AppBackground />
        <ProposalLoadingState title="Nous retrouvons tes propositions" subtitle="Ta progression est en cours de restauration." />
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <AppBackground />
      {phase === 'entry' ? (
        <ProposalSessionEntry
          sessions={sessions}
          activeSessionId={activeSessionId}
          onResume={resumeSession}
          onStartNew={() => { setCustomizing(false); startNewSession(); }}
          onHistory={() => showHistory()}
        />
      ) : null}

      {quick ? (
        <ScrollView contentContainerStyle={[styles.summaryContent, { flexGrow: 1, justifyContent: 'center', paddingTop: 64 }]}>
          <BrandMark size={62} />
          <Text style={styles.summaryTitle}>On te trouve une sortie ?</Text>
          <View style={styles.quickCard}>
            <Text style={styles.stateEyebrow}>TES PROPOSITIONS</Text>
            <Text style={styles.stateTitle}>{anchor ? anchor.label + ' · ' + preferences.radiusKm + ' km'
              : residence.pending ? 'Recherche de ta ville…' : 'Choisis un point de départ'}</Text>
            <Text style={styles.stateSubtitle}>{preferences.dateWindow === 'custom'
              ? formatProposalCustomDateLabel(preferences.customStartDate, preferences.customEndDate)
              : DATE_OPTIONS.find(item => item.value === preferences.dateWindow)?.label}</Text>
            <Text style={styles.stateSubtitle}>{waitingThemes ? "Chargement de tes envies…" : !picked.length || picked.length === categories.length
              ? 'Toutes les catégories' : picked.map(getProposalCategoryLabel).join(' · ')}</Text>
          </View>
          <Button title={anchor ? 'C’est parti !' : 'Choisir un lieu'} fullWidth
            disabled={Boolean((owner && !hidden.loaded) || waitingThemes || residence.pending)}
            onPress={() => prepare(false)} />
          <Button title="Modifier mes critères" variant="ghost" fullWidth onPress={() => prepare(true)} />
          {!!sessions.length && <Button title="Mes sélections" variant="ghost" onPress={showEntry} />}
        </ScrollView>
      ) : phase === 'wizard' ? (
        <ProposalWizard
          step={wizardStep}
          preferences={preferences}
          categories={categories}
          locationLoading={locationLoading && wantsCurrentLocation}
          locationAvailable={Boolean(currentLocation)}
          onUseCurrentLocation={handleCurrentLocation}
          onStepChange={setWizardStep}
          onToggleCategory={toggleCategory}
          onSelectAllCategories={setCategories}
          onRadiusChange={setRadius}
          onAnchorChange={setAnchor}
          onDateWindowChange={setDateWindow}
          onCustomDateChange={setCustomDateRange}
          onGenerate={() => void generatePool({ resetSession: true })}
          onExit={() => setCustomizing(false)}
        />
      ) : null}

      {phase === 'loading' ? <ProposalLoadingState /> : null}

      {phase === 'deck' && currentEvent && preferences.anchor ? (
        <HideMomentProvider
          user={hidden.user}
          guest={() => setGuestGate('Masquer un moment')}
          onSavingChange={setProcessingDecision}
        >
          <ProposalSwipeDeck
            key={`${currentEvent.id}:${cardRevision}`}
            event={currentEvent}
            nextEvent={nextEvent}
            currentIndex={currentIndex}
            total={pool.length}
            anchor={preferences.anchor}
            categories={categories}
            disabled={processingDecision}
            onDecision={(decision) => void handleDecision(currentEvent.id, decision)}
            onPause={pauseSession}
            onOpenDetails={openEventDetails}
          />
        </HideMomentProvider>
      ) : null}

      {phase === 'empty' ? (
        <ProposalEmptyState
          error={loadError}
          radiusKm={preferences.radiusKm}
          onRetry={() => void generatePool({ resetSession: false })}
          onRelax={() => {
            setRadius(50);
            editPreferences();
            setWizardStep(1);
          }}
        />
      ) : null}

      {phase === 'summary' ? (
        <ProposalSummary
          onDigest={digestId ? () => router.push(`/notifications/digest?id=${digestId}` as never) : undefined}
          likedEvents={likedEvents}
          onMore={() => void generatePool({ resetSession: false })}
          onEdit={() => { setCustomizing(true); editPreferences(); }}
          onFavorites={() => router.push('/(tabs)/favorites' as any)}
          onHistory={() => showHistory()}
          onOpenDetails={openEventDetails}
        />
      ) : null}

      {phase === 'history' ? (
        <ProposalHistory
          sessions={sessions}
          selectedSessionId={selectedSessionId}
          busyEventId={historyBusyEventId}
          deleteBusy={historyDeleteBusy}
          onBack={showEntry}
          onSelectSession={selectHistorySession}
          onResume={resumeSession}
          onDeleteSession={(sessionId) => confirmHistoryDeletion([sessionId])}
          onDeleteAll={() => confirmHistoryDeletion(sessions.map((item) => item.id))}
          onRevise={(sessionId, eventId, decision) => void handleReviseDecision(sessionId, eventId, decision)}
          onOpenDetails={openEventDetails}
        />
      ) : null}
      <GuestGateModal
        visible={!!guestGate}
        title={guestGate}
        onClose={() => setGuestGate('')}
        onSignUp={() => {
          if (guestGate === 'Enregistrer ce coup de cœur') rememberAgendaIntent(currentEvent?.id);
          setGuestGate('');
          router.push('/auth/register' as any);
        }}
        onSignIn={() => {
          if (guestGate === 'Enregistrer ce coup de cœur') rememberAgendaIntent(currentEvent?.id);
          setGuestGate('');
          router.push('/auth/login' as any);
        }}
      />
    </GestureHandlerRootView>
  );
}

function ProposalLoadingState({
  title = 'On prépare tes propositions',
  subtitle = 'Nous recherchons les meilleurs événements autour de toi.',
}: {
  title?: string;
  subtitle?: string;
}) {
  const rotation = useSharedValue(0);
  useEffect(() => {
    rotation.value = withRepeat(withTiming(1, { duration: 1300, easing: Easing.linear }), -1, false);
  }, [rotation]);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value * 360}deg` }],
  }));

  return (
    <View style={styles.centeredState} accessibilityRole="progressbar">
      <View style={styles.loaderHalo}>
        <Animated.View style={animatedStyle}>
          <WandSparkles size={52} color={colors.brand.secondary} />
        </Animated.View>
      </View>
      <Text style={styles.stateEyebrow}>ROULEMENT DE TAMBOUR…</Text>
      <Text style={styles.stateTitle}>{title}</Text>
      <Text style={styles.stateSubtitle}>{subtitle}</Text>
      <View style={styles.loadingDots}>
        <View style={styles.loadingDot} />
        <View style={[styles.loadingDot, styles.loadingDotMuted]} />
        <View style={[styles.loadingDot, styles.loadingDotFaint]} />
      </View>
    </View>
  );
}

function ProposalEmptyState({
  error,
  radiusKm,
  onRetry,
  onRelax,
}: {
  error: string | null;
  radiusKm: number;
  onRetry: () => void;
  onRelax: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.centeredState, { paddingTop: insets.top }]}> 
      <View style={styles.emptyIcon}>
        {error ? <RefreshCw size={42} color={colors.brand.secondary} /> : <LocationIcon size={42} color={colors.brand.secondary} />}
      </View>
      <Text style={styles.stateTitle}>{error ? 'La recherche a été interrompue' : 'On élargit un peu tes envies ?'}</Text>
      <Text style={styles.stateSubtitle}>
        {error || `Aucun événement ne correspond à tous tes critères dans un rayon de ${radiusKm} km.`}
      </Text>
      <TouchableOpacity style={styles.primaryAction} onPress={error ? onRetry : onRelax}>
        <Text style={styles.primaryActionText}>{error ? 'Réessayer' : 'Assouplir mes critères'}</Text>
      </TouchableOpacity>
      {error ? (
        <TouchableOpacity style={styles.secondaryAction} onPress={onRelax}>
          <SlidersHorizontal size={18} color={colors.brand.text} />
          <Text style={styles.secondaryActionText}>Modifier mes critères</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity style={styles.secondaryAction} onPress={onRetry}>
          <RefreshCw size={18} color={colors.brand.text} />
          <Text style={styles.secondaryActionText}>Relancer la recherche</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function ProposalSummary({
  onDigest,
  likedEvents,
  onMore,
  onEdit,
  onFavorites,
  onHistory,
  onOpenDetails,
}: {
  likedEvents: EventWithCreator[];
  onDigest?: () => void;
  onMore: () => void;
  onEdit: () => void;
  onFavorites: () => void;
  onHistory: () => void;
  onOpenDetails: (eventId: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const { profile, user, session } = useAuth();
  const isLiked = useLikesStore((state) => state.isLiked);
  const isFavorite = useFavoritesStore((state) => state.isFavorite);
  const [heartBusyId, setHeartBusyId] = useState<string | null>(null);

  const handleHeart = async (event: EventWithCreator) => {
    const userId = profile?.id || user?.id || session?.user?.id;
    if (!userId || heartBusyId) return;
    setHeartBusyId(event.id);
    try {
      const before = {
        isLiked: useLikesStore.getState().isLiked(event.id),
        isFavorite: useFavoritesStore.getState().isFavorite(event.id),
      };
      await toggleEventHeart(userId, event, before);

      haptics.selection();
    } catch (error) {
      console.warn('[Proposals] heart failed', error);
      Alert.alert('Coup de cœur non enregistré', 'Réessaie dans un instant.');
    } finally {
      setHeartBusyId(null);
    }
  };

  return (
    <View style={styles.summaryRoot}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.summaryContent, { paddingTop: insets.top + spacing.lg }]}
      >
        <View style={styles.summaryIcon}><Sparkles size={28} color={colors.brand.primary} /></View>
        <Text style={styles.stateEyebrow}>TU AS FAIT LE TOUR !</Text>
        <Text style={styles.summaryTitle}>
          {likedEvents.length > 0
            ? `${likedEvents.length} coup${likedEvents.length > 1 ? 's' : ''} de cœur`
            : 'Pas de coup de cœur cette fois'}
        </Text>
        <Text style={styles.summarySubtitle}>
          {likedEvents.length > 0
            ? 'Tes coups de cœur ont été ajoutés à tes favoris.'
            : 'On peut élargir la recherche ou repartir avec de nouvelles envies.'}
        </Text>

        <View style={styles.summaryList}>
          {likedEvents.map((event) => {
            const image = getEventImageUrls(event)[0];
            const date = getHumanizedDate(event, { includeTime: false });
            const hearted = isFavorite(event.id) || isLiked(event.id);
            return (
              <TouchableOpacity
                key={event.id}
                style={styles.summaryCard}
                onPress={() => onOpenDetails(event.id)}
                activeOpacity={0.82}
              >
                {image ? (
                  <EventCoverImage
                    uri={image}
                    recyclingKey={event.id}
                    variant="list"
                    style={styles.summaryImage}
                  />
                ) : (
                  <View style={[styles.summaryImage, styles.summaryImageFallback]}>
                    <DateIcon size={24} color={colors.brand.secondary} />
                  </View>
                )}
                <View style={styles.summaryCardCopy}>
                  <Text style={styles.summaryCardTitle} numberOfLines={2}>{event.title}</Text>
                  <Text style={styles.summaryCardDate} numberOfLines={1}>{date.startLine}</Text>
                </View>
                <TouchableOpacity
                  style={[styles.favoriteButton, hearted && styles.favoriteButtonActive]}
                  onPress={(pressEvent) => {
                    pressEvent.stopPropagation();
                    void handleHeart(event);
                  }}
                  disabled={heartBusyId === event.id}
                  accessibilityRole="button"
                  accessibilityLabel={hearted ? 'Retirer des coups de cœur' : 'Ajouter aux coups de cœur'}
                >
                  {heartBusyId === event.id ? (
                    <ActivityIndicator size="small" color={colors.brand.secondary} />
                  ) : (
                    <HeartIcon size={20} color={colors.brand.error} fill={hearted ? colors.brand.error : 'transparent'} />
                  )}
                </TouchableOpacity>
              </TouchableOpacity>
            );
          })}
        </View>

        {onDigest && (
          <TouchableOpacity style={styles.primaryAction} onPress={onDigest}>
            <Text style={styles.primaryActionText}>Retrouver la liste complète et la carte</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.primaryAction} onPress={onMore}>
          <RefreshCw size={18} color={colors.brand.primary} />
          <Text style={styles.primaryActionText}>Découvrir 20 autres sorties</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryAction} onPress={onEdit}>
          <SlidersHorizontal size={18} color={colors.brand.text} />
          <Text style={styles.secondaryActionText}>Modifier mes envies</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.textAction} onPress={onFavorites}>
          <HeartIcon size={17} color={colors.brand.error} />
          <Text style={styles.textActionText}>Voir mes favoris</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.textAction} onPress={onHistory}>
          <DateIcon size={17} color={colors.brand.secondary} />
          <Text style={styles.textActionText}>Voir mon historique</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.brand.page },
  centeredState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  loaderHalo: { width: 116, height: 116, borderRadius: 58, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xl, backgroundColor: colors.brand.surfaceMuted, borderWidth: 1, borderColor: 'rgba(124, 181, 24, 0.35)' },
  stateEyebrow: { ...typography.label, fontSize: 11, letterSpacing: 1.4, color: colors.brand.secondary, textAlign: 'center' },
  stateTitle: { ...typography.h3, color: colors.brand.text, textAlign: 'center', marginTop: spacing.sm },
  stateSubtitle: { ...typography.body, color: colors.brand.textSecondary, textAlign: 'center', marginTop: spacing.sm, maxWidth: 440 },
  loadingDots: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl },
  loadingDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.brand.secondary },
  loadingDotMuted: { opacity: 0.55 },
  loadingDotFaint: { opacity: 0.25 },
  emptyIcon: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg, backgroundColor: colors.brand.surface },
  primaryAction: { minHeight: 54, width: '100%', maxWidth: 440, marginTop: spacing.xl, flexDirection: 'row', gap: spacing.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: borderRadius.full, backgroundColor: colors.brand.secondary },
  primaryActionText: { ...typography.bodyBold, color: colors.brand.primary },
  secondaryAction: { minHeight: 52, width: '100%', maxWidth: 440, marginTop: spacing.sm, flexDirection: 'row', gap: spacing.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: borderRadius.full, borderWidth: 1, borderColor: '#475569' },
  secondaryActionText: { ...typography.label, color: colors.brand.text },
  quickCard: { width: '100%', backgroundColor: colors.brand.surface, borderRadius: 24, padding: 22, marginVertical: 24, alignItems: 'center' },
  summaryRoot: { flex: 1 },
  summaryContent: { alignItems: 'center', paddingHorizontal: spacing.lg, paddingBottom: 120 },
  summaryIcon: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md, backgroundColor: colors.brand.secondary },
  summaryTitle: { ...typography.h2, color: colors.brand.text, textAlign: 'center', marginTop: spacing.sm },
  summarySubtitle: { ...typography.body, color: colors.brand.textSecondary, textAlign: 'center', marginTop: spacing.sm, maxWidth: 500 },
  summaryList: { width: '100%', maxWidth: 520, marginTop: spacing.xl, gap: spacing.sm },
  summaryCard: { minHeight: 84, flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.brand.line },
  summaryImage: { width: 68, height: 68, borderRadius: borderRadius.md, backgroundColor: '#243136' },
  summaryImageFallback: { alignItems: 'center', justifyContent: 'center' },
  summaryCardCopy: { flex: 1, marginHorizontal: spacing.md },
  summaryCardTitle: { ...typography.h6, color: colors.brand.text },
  summaryCardDate: { ...typography.bodySmall, color: colors.brand.textSecondary, marginTop: 3 },
  favoriteButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#365867' },
  favoriteButtonActive: { backgroundColor: colors.brand.secondary, borderColor: colors.brand.secondary },
  textAction: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg, padding: spacing.sm },
  textActionText: { ...typography.label, color: colors.brand.secondary },
});
