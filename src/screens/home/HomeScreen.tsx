import React, { useEffect, useRef, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { BrandIcon } from '@/components/ui/BrandIcon';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GuestGateModal } from '@/components/auth/GuestGateModal';
import { ContextualHero } from '@/components/home/ContextualHero';
import { HomeSearchMenu } from '@/components/home/HomeSearchMenu';
import { HomeMapAction } from '@/components/home/HomeMapAction';
import { useNotebookEvents } from '@/hooks/useNotebookEvents';
import { HomeHeader } from '@/components/home/HomeHeader';
import { TerritoryIntro } from '@/components/home/TerritoryIntro';
import { PublicationViewer, type PublicationSelection } from '@/components/home/PublicationViewer';
import { LatestTerritoryEvents } from '@/components/home/LatestTerritoryEvents';
import { NewDiscoveriesBanner } from '@/components/home/NewDiscoveriesBanner';
import { DailyGemCard } from '@/components/home/DailyGemCard';
import { TerritoryLifeSection } from '@/components/home/TerritoryLifeSection';
import { LANDSCAPE_HEIGHT } from '@/components/home/TerritoryLandscape';
import { TerritoryActivitySection } from '@/components/home/TerritoryActivitySection';
import { HomeLumiaProposals } from '@/components/home/HomeLumiaProposals';
import { LocalPulseCard } from '@/components/home/LocalPulseCard';
import { NearbyMomentsSection } from '@/components/home/NearbyMomentsSection';
import { NextMomentCard } from '@/components/home/NextMomentCard';
import { PendingSuggestionAccess } from '@/components/home/PendingSuggestionAccess';
import { SocialSignalCard } from '@/components/home/SocialSignalCard';
import { AdCard } from '@/components/ads/AdCard';
import { EmptyState } from '@/components/ui';
import { features } from '@/config/features';
import { colors, spacing } from '@/constants/theme';
import { useLumiaTourTarget } from '@/hooks/useLumiaTourTarget';
import { useAccountIdentity } from '@/hooks/useAccountIdentity';
import { useHomeFeed } from '@/hooks/useHomeFeed';
import { useTerritoryGem } from '@/hooks/useTerritoryGem';
import { useTerritoryWeather } from '@/hooks/useTerritoryWeather';
import { useTerritoryOverview } from '@/hooks/useTerritoryOverview';
import { useTerritorySignals } from '@/hooks/useTerritorySignals';
import type { TerritoryMemory, TerritoryPulseItem } from '@/services/territory-signals.service';
import { AnalyticsService } from '@/services/analytics.service';
import { selectPulseRows } from '@/utils/territory-pulse';
import { haptics } from '@/utils/haptics';
import { buildTerritoryGreeting, nearestTerritoryRadius, nextTerritoryRadius, type Notebook } from '@/utils/territory-activity';
import { CONTRIBUTION_FAB_STACK_SPACE } from '@/utils/contribution-fab';

const LocationGlyph = ({ size = 32 }: { size?: number }) => <BrandIcon name="pin" size={size} />;

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
  const [menu, setMenu] = useState<'choice' | 'events' | null>(null);
  const openSearch = () => setMenu('events');
  const [book, setBook] = useState<Notebook | null>(null);
  const feed = useHomeFeed(book);
  const [publications, setPublications] = useState<PublicationSelection | null>(null);
  const { previewDay } = feed;
  const selectBook = (next: Notebook | null) => {
    setBook(next);
    setMenu(null);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const setRadius = (radiusKm: number) => book ? setBook({ ...book, radiusKm }) : feed.setBrowseRadius(radiusKm);
  const dateLabel = previewDay
    ? new Date(previewDay + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : 'Aujourd’hui';
  const territoryEnabled = features.homeTerritory;
  const [sceneVisible, setSceneVisible] = useState(true);
  const viewport = useRef({ top: 0, height: 0, sceneTop: 0, sceneHeight: 0, visible: true });
  const updateVisibility = () => {
    const v = viewport.current;
    if (!v.height || !v.sceneHeight) return;
    const visible = v.top < v.sceneTop + Math.min(v.sceneHeight, LANDSCAPE_HEIGHT) && v.top + v.height > v.sceneTop;
    if (v.visible !== visible) {
      v.visible = visible;
      setSceneVisible(visible);
    }
  };
  const territory = useTerritoryOverview({
    enabled: territoryEnabled,
    previewDay,
    snapped: feed.snappedCenter,
    cellKey: feed.territoryCellKey,
    radiusKm: feed.browseRadiusKm,
    userKey: feed.profile?.id || 'guest',
  });
  const dated = useNotebookEvents(previewDay ? territory.overview?.ids.today : undefined);
  const conditions = useTerritoryWeather(territoryEnabled && !previewDay ? feed.snappedCenter : null, territory.now);
  const gemEnabled = territoryEnabled && !previewDay && Boolean(feed.profile?.id);
  const gem = useTerritoryGem({
    enabled: gemEnabled,
    userKey: feed.profile?.id ?? 'guest',
    center: feed.snappedCenter,
    radiusKm: feed.browseRadiusKm,
    now: territory.now,
  });
  const signals = useTerritorySignals({
    albumEnabled: features.eventAlbum,
    userKey: feed.profile?.id ?? 'guest',
    now: territory.now,
    enabled: territoryEnabled && !previewDay,
    center: feed.snappedCenter,
    radiusKm: feed.browseRadiusKm,
  });
  const social = !previewDay && feed.socialSignal?.eventId !== gem.event?.id ? feed.socialSignal : null;
  const { rows, showSocial } = selectPulseRows(signals.pulse, signals.memories, social?.eventId);
  const pulseIds = rows.map(item => item.eventId);
  if (showSocial && social) pulseIds.push(social.eventId);
  const seenTerritory = useRef('');
  const seenIndex = useRef('');
  const seenGem = useRef('');
  const seenMemories = useRef('');
  const seenPulse = useRef('');
  const { accountKind } = useAccountIdentity();
  const headerProfileTour = useLumiaTourTarget('headerProfile');
  const headerChatTour = useLumiaTourTarget(features.lumiaChat ? 'headerChat' : undefined);
  const headerNotificationsTour = useLumiaTourTarget('headerNotifications');

  useEffect(() => {
    if (!__DEV__ || !features.ads) return;
    console.warn('[ads] accueil', {
      zone: Boolean(feed.browseCenter),
      loading: feed.poolLoading,
      error: feed.poolError,
      sorties: feed.rankedEvents.length,
    });
  }, [feed.browseCenter, feed.poolLoading, feed.poolError, feed.rankedEvents.length]);

  useEffect(() => {
    if (!territoryEnabled || !feed.territorySource || !feed.territoryCellKey) return;
    const signature = `${feed.territorySource}:${feed.territoryCellKey}:${feed.browseRadiusKm}`;
    if (seenTerritory.current === signature) return;
    const first = seenTerritory.current === '';
    seenTerritory.current = signature;
    if (first) return;
    AnalyticsService.track('home_territory_changed', {
      source: feed.territorySource,
      radius_bucket: nearestTerritoryRadius(feed.browseRadiusKm),
    });
  }, [feed.browseRadiusKm, feed.territoryCellKey, feed.territorySource, territoryEnabled]);

  useEffect(() => {
    const overview = territory.overview;
    if (!territoryEnabled || !overview || !feed.territoryCellKey) return;
    const signature = `${feed.territoryCellKey}:${feed.browseRadiusKm}:${overview.reliability}:${overview.index ?? 'none'}`;
    if (seenIndex.current === signature) return;
    seenIndex.current = signature;
    const radiusBucket = nearestTerritoryRadius(feed.browseRadiusKm);
    AnalyticsService.track('home_module_impression', { module: 'territory', radius_bucket: radiusBucket });
    AnalyticsService.track('local_activity_index_viewed', overview.reliability === 'ok'
      ? { reliability: 'ok', index: overview.index ?? 0, radius_bucket: radiusBucket }
      : { reliability: 'insufficient', radius_bucket: radiusBucket });
  }, [feed.browseRadiusKm, feed.territoryCellKey, territory.overview, territoryEnabled]);

  useEffect(() => {
    if (!gem.gem || !feed.territoryCellKey) return;
    const signature = `${feed.territoryCellKey}:${gem.gem.radiusKm}:${gem.gem.status}`;
    if (seenGem.current === signature) return;
    seenGem.current = signature;
    AnalyticsService.track('home_module_impression', {
      module: 'daily_gem',
      radius_bucket: gem.gem.radiusKm,
    });
  }, [feed.territoryCellKey, gem.gem]);

  useEffect(() => {
    if (!signals.memories.length || !feed.territoryCellKey) return;
    const bucket = nearestTerritoryRadius(feed.browseRadiusKm);
    const signature = `${feed.territoryCellKey}:${bucket}:memories`;
    if (seenMemories.current === signature) return;
    seenMemories.current = signature;
    AnalyticsService.track('home_module_impression', {
      module: 'territory_memories',
      radius_bucket: bucket,
    });
  }, [feed.browseRadiusKm, feed.territoryCellKey, signals.memories.length]);

  useEffect(() => {
    if (!pulseIds.length || !feed.territoryCellKey) return;
    const bucket = nearestTerritoryRadius(feed.browseRadiusKm);
    const signature = `${feed.territoryCellKey}:${bucket}:pulse`;
    if (seenPulse.current === signature) return;
    seenPulse.current = signature;
    AnalyticsService.track('home_module_impression', {
      module: 'territory_pulse',
      radius_bucket: bucket,
    });
  }, [feed.browseRadiusKm, feed.territoryCellKey, pulseIds.length]);

  const openMemory = (memory: TerritoryMemory) => {
    AnalyticsService.track('local_memory_opened', { event_id: memory.eventId });
    const target = memory.kind === 'photo' ? 'postId=' + encodeURIComponent(memory.viewKey) : 'commentId=' + memory.postId;
    router.push(`/events/${memory.eventId}/album?${target}` as never);
  };
  const openPulseItem = (item: TerritoryPulseItem) => {
    AnalyticsService.track('local_pulse_opened', { kind: item.kind });
    if (item.kind === 'memory' && item.viewKey) {
      router.push(`/events/${item.eventId}/album?postId=${encodeURIComponent(item.viewKey)}` as never);
      return;
    }
    router.push(`/map-event/${item.eventId}?origin=home-list` as never);
  };

  const widerRadius = territoryEnabled ? nextTerritoryRadius(feed.browseRadiusKm) : null;
  const territoryLabel = !territoryEnabled || !feed.browseCenter
    ? null
    : feed.territorySource === 'manual'
      ? feed.zoneLabel
      : territory.overview?.dominantCity
        || (feed.territorySource === 'last_known' ? 'Dernière zone consultée' : 'Autour de toi');

  return (
    <View style={styles.container}>
      <View style={{ marginTop: insets.top }}>
        <HomeHeader
          greeting={feed.greeting}
          territoryMode={territoryEnabled}
          conditions={previewDay ? undefined : conditions}
          weatherPlace={feed.territorySource === 'gps' ? 'Autour de toi' : territoryLabel}
          avatarUrl={feed.profile?.avatar_url}
          displayName={feed.profile?.display_name}
          showLumia={feed.showLumia}
          unreadNotifications={feed.unreadNotifications}
          onSubmitSearch={openSearch}
          onPressProfile={feed.openProfile}
          onPressLumia={() => router.push('/lumia-chat' as never)}
          onPressNotifications={feed.openNotifications}
          profileTour={headerProfileTour}
          lumiaTour={headerChatTour}
          notificationsTour={headerNotificationsTour}
        />
      </View>
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.content}
        scrollEventThrottle={100}
        onLayout={event => {
          viewport.current.height = event.nativeEvent.layout.height;
          updateVisibility();
        }}
        onScroll={territoryEnabled ? event => {
          viewport.current.top = event.nativeEvent.contentOffset.y;
          updateVisibility();
        } : undefined}
        refreshControl={
          <RefreshControl
            refreshing={feed.refreshing}
            onRefresh={() => {
              void feed.refresh();
              void territory.refresh();
              void gem.refresh();
              void signals.refresh();
            }}
            tintColor={colors.brand.secondary}
          />
        }
      >
        <View style={[styles.stack, territoryEnabled && styles.territoryStack]}>
          {territoryEnabled ? (
            <View style={styles.intro}>
              <TerritoryIntro
                greeting={book ? dateLabel : buildTerritoryGreeting(feed.profile?.display_name, territory.now)}
                label={territoryLabel}
                radiusKm={feed.browseRadiusKm}
                onRadius={setRadius}
                onSearch={() => setMenu('choice')}
                onUseMyPosition={!book && feed.territorySource === 'manual' ? () => {
                  feed.useMyPosition();
                  if (!feed.deviceLocated) void feed.requestPermission();
                } : undefined}
              />
              {book && <HomeMapAction variant="textOnly" label="Retour à mon accueil"
                accessibilityLabel="Retour à mon accueil" onPress={() => selectBook(null)} />}
              {!previewDay && territory.since && territory.overview ? (
                <NewDiscoveriesBanner
                  count={territory.overview.counts.sinceVisit}
                  truncated={territory.overview.truncated.sinceVisit}
                  onPress={() => {
                    const overview = territory.overview;
                    if (!overview) return;
                    AnalyticsService.track('home_new_discoveries_opened', {
                      metric: 'since_visit',
                      count: overview.counts.sinceVisit,
                    });
                    feed.openExactEvents(overview.ids.sinceVisit, null);
                  }}
                />
              ) : null}
              {!previewDay && territory.overview && !feed.poolLoading ? (
                <LatestTerritoryEvents
                  key={JSON.stringify([feed.profile?.id, feed.territoryCellKey, feed.browseRadiusKm])}
                  pool={feed.poolEvents}
                  ids={territory.overview.ids.recent.length || territory.overview.ids.sinceVisit.length
                    ? [...territory.overview.ids.recent, ...territory.overview.ids.sinceVisit]
                    : signals.pulse.filter(item => item.kind === 'new_event').map(item => item.eventId)}
                  now={territory.now}
                  onSelect={(events, index) => setPublications({ events, index, userId: feed.profile?.id })}
                />
              ) : null}
            </View>
          ) : null}
          {territoryEnabled && feed.snappedCenter ? (
            <TerritoryActivitySection
              dated={!!previewDay}
              conditions={conditions}
              visible={sceneVisible}
              onBounds={(y, height) => {
                viewport.current.sceneTop = y;
                viewport.current.sceneHeight = height;
                updateVisibility();
              }}
              overview={territory.overview}
              loading={territory.loading}
              error={territory.error}
              radiusKm={feed.browseRadiusKm}
              onWiden={setRadius}
              onRetry={() => { void territory.refresh(); }}
              onOpenInfo={() => {
                AnalyticsService.track('local_activity_info_opened', {
                  reliability: territory.overview?.reliability ?? 'insufficient',
                });
              }}
              onMetric={(metric) => {
                const overview = territory.overview;
                if (!overview) return;
                AnalyticsService.track('territory_metric_clicked', {
                  metric,
                  count: overview.counts[metric],
                });
                feed.openExactEvents(overview.ids[metric], metric === 'recent' ? null : 'today');
              }}
            />
          ) : null}
          {!territoryEnabled ? <ContextualHero hero={feed.hero} /> : null}
          {!book && feed.nextEvent ? (
            <NextMomentCard
              event={feed.nextEvent}
              distanceLabel={feed.distanceLabelFor(feed.nextEvent)}
              hearted={feed.isHearted(feed.nextEvent.id)}
              pending={feed.pendingHearts.has(feed.nextEvent.id)}
              onPress={() => feed.openEvent(feed.nextEvent!)}
              onToggleHeart={() => { if (feed.nextEvent) void feed.toggleHeart(feed.nextEvent); }}
              onOpenAgenda={feed.openAgenda}
            />
          ) : null}
          <PendingSuggestionAccess />
          {!feed.browseCenter ? <EmptyState
            icon={LocationGlyph}
            title={feed.locationLoading ? 'Choisis ton point de départ' : 'Où as-tu envie de sortir ?'}
            subtitle="Explore autour de ta position ou choisis une commune."
            ctaLabel="Rechercher un lieu"
            onCtaPress={territoryEnabled ? () => setMenu('choice') : openSearch}
            secondaryCtaLabel={feed.locationLoading ? undefined : 'Utiliser ma position'}
            onSecondaryCtaPress={feed.requestPermission}
          /> : <NearbyMomentsSection
            key={previewDay || 'live'}
            dated={!!previewDay}
            radar={territoryEnabled}
            footer={!previewDay && territoryEnabled && feed.pulse ? (
              <LocalPulseCard compact pulse={feed.pulse} complete={feed.complete} onExplore={feed.openPulse} />
            ) : null}
            slot={feed.slot}
            events={previewDay ? dated.events : feed.rankedEvents}
            totalCount={previewDay ? territory.overview?.counts.today ?? 0 : feed.slotCount}
            complete={previewDay ? true : feed.complete}
            loading={previewDay ? territory.loading || dated.loading : feed.poolLoading}
            error={previewDay ? territory.error || dated.error : feed.poolError}
            zoneLabel={feed.zoneLabel}
            radiusKm={feed.browseRadiusKm}
            onRadiusChange={setRadius}
            reasonFor={feed.reasonFor}
            pendingHearts={feed.pendingHearts}
            onRetry={previewDay ? territory.error ? territory.refresh : dated.retry : feed.retry}
            distanceLabelFor={feed.distanceLabelFor}
            isHearted={feed.isHearted}
            canWiden={territoryEnabled ? widerRadius != null : feed.canWiden}
            showNextDays={!previewDay}
            onSlotChange={feed.setSlot}
            onPressEvent={feed.openEvent}
            onToggleHeart={(event) => void feed.toggleHeart(event)}
            onOpenMap={feed.openMapForSlot}
            onWiden={widerRadius != null ? () => setRadius(widerRadius) : feed.widen}
            onNextDays={feed.showNextDays}
          />}
          {!previewDay && gem.gem && (gem.gem.status === 'sealed' || gem.event) ? (
            <DailyGemCard
              key={gem.key}
              radiusKm={gem.gem.radiusKm}
              event={gem.gem.status === 'revealed' ? gem.event : null}
              revealing={gem.revealing}
              distanceLabel={gem.event ? feed.distanceLabelFor(gem.event) : null}
              onReveal={() => {
                haptics.light();
                return gem.reveal().then((result) => {
                  if (!result) {
                    Alert.alert('Pépite indisponible', 'Impossible d’afficher cette sortie. Réessaie dans un instant.');
                    return false;
                  }
                  AnalyticsService.track('daily_gem_revealed', {
                    radius_bucket: result.radiusKm,
                    replaced: result.replaced,
                  });
                  return true;
                });
              }}
              onOpen={feed.openTerritoryGem}
            />
          ) : null}
          {/* Keep the discovery sequence together, then separate it from community content. */}
          {!previewDay && features.ads && feed.browseCenter && !feed.poolLoading && !feed.poolError && feed.rankedEvents.length > 0 ? (
            <AdCard slotId="home" inset />
          ) : null}
          {territoryEnabled && !previewDay ? (
            <TerritoryLifeSection
              key={JSON.stringify([feed.profile?.id, feed.territoryCellKey, feed.browseRadiusKm])}
              memories={signals.memories}
              memoryError={signals.memoryError}
              onRetry={signals.retryMemories}
              userId={feed.profile?.id}
              loadMore={signals.nextMemories}
              onChanged={() => { void signals.refresh(); }}
              items={rows}
              now={territory.now}
              social={showSocial ? social : null}
              onOpenMemory={openMemory}
              onOpenPulse={openPulseItem}
              onOpenSocial={() => {
                const event = feed.poolEvents.find((item) => item.id === feed.socialSignal?.eventId);
                if (event) feed.openEvent(event);
              }}
              onSeeAll={() => feed.openExactEvents(pulseIds, null)}
            />
          ) : null}
          {!territoryEnabled && feed.pulse ? <LocalPulseCard pulse={feed.pulse} complete={feed.complete} onExplore={feed.openPulse} /> : null}
          {!territoryEnabled && feed.socialSignal ? (
            <SocialSignalCard
              signal={feed.socialSignal}
              onPress={() => {
                const event = feed.poolEvents.find((item) => item.id === feed.socialSignal?.eventId);
                if (event) feed.openEvent(event);
              }}
            />
          ) : null}
          {accountKind === 'professionnel' ? null : (
            <HomeLumiaProposals compact={territoryEnabled} onPress={feed.openProposals} />
          )}
        </View>
      </ScrollView>
      {menu && <HomeSearchMenu
        initial={{ center: feed.browseCenter, label: territoryLabel || feed.zoneLabel, radiusKm: feed.browseRadiusKm, day: previewDay || feed.dayKey }}
        onClose={() => setMenu(null)}
        search={menu === 'events'}
        hasLocation={feed.deviceLocated}
        onSearch={openSearch}
        onApply={() => {
          setMenu(null);
          feed.showSearchResults();
        }}
        onSelect={selectBook}
      />}
      {publications && publications.userId === feed.profile?.id && (
        <PublicationViewer
          selection={publications}
          isHearted={feed.isHearted}
          pendingHearts={feed.pendingHearts}
          onToggleHeart={feed.toggleHeart}
          onOpen={feed.openEvent}
          onClose={() => setPublications(null)}
        />
      )}
      <GuestGateModal
        visible={feed.guestGateOpen}
        title={feed.guestGateTitle}
        onClose={feed.closeGuestGate}
        onSignUp={() => {
          feed.closeGuestGate();
          router.push('/auth/register' as never);
        }}
        onSignIn={() => {
          feed.closeGuestGate();
          router.push('/auth/login' as never);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.brand.page,
  },
  content: {
    paddingBottom: spacing.xl * 3 + CONTRIBUTION_FAB_STACK_SPACE,
    gap: spacing.md,
  },
  intro: { gap: spacing.xs },
  territoryStack: { gap: spacing.md },
  stack: {
    gap: spacing.lg,
  },
});
