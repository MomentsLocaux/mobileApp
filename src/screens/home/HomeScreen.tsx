import { useAuthStore } from '@/state/auth';
import { visibleEventIds } from '@/utils/hidden-events';
import { useReportHomeReady } from '@/hooks/useColdStartPresentation';
import { useHomeTiming } from '@/hooks/useHomeTiming';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Text, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { BrandIcon } from '@/components/ui/BrandIcon';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GuestGateModal } from '@/components/auth/GuestGateModal';
import { ContextualHero } from '@/components/home/ContextualHero';
import { HomeSearchMenu } from '@/components/home/HomeSearchMenu';
import { HomeMapAction } from '@/components/home/HomeMapAction';
import { useHomeLayout } from '@/store/homeLayoutStore';
import { useHomeSchedule } from '@/hooks/useHomeSchedule';
import type { ScheduleMetric } from '@/utils/home-schedule';
import { ScheduleTile } from '@/components/home/HomeDiscoveryWidgets';
import { TerritoryNotebook } from '@/components/home/TerritoryNotebook';
import { useNotebookEvents } from '@/hooks/useNotebookEvents';
import { type HomeLayout, widgetRegistry, type Widget } from '@/utils/home-preferences';
import { HomeDashboard } from '@/components/home/HomeDashboard';
import { HomeWeatherBadge } from '@/components/home/HomeWeatherBadge';
import { HomeHeader } from '@/components/home/HomeHeader';
import { HomeShortcuts, TerritoryIntro } from '@/components/home/TerritoryIntro';
import { useLatestPublications } from '@/hooks/useLatestPublications';
import { LatestTerritoryEvents } from '@/components/home/LatestTerritoryEvents';
import { PublicationViewer, type PublicationSelection } from '@/components/home/PublicationViewer';
import { HideMomentProvider } from '@/components/search/HideMoment';
import { PAGE_SIZE } from '@/utils/publications';
import { DailyGemCard } from '@/components/home/DailyGemCard';
import { TerritoryLifeSection } from '@/components/home/TerritoryLifeSection';
import { LANDSCAPE_HEIGHT } from '@/components/home/TerritoryLandscape';
import { TerritoryActivitySection } from '@/components/home/TerritoryActivitySection';
import { HomeLumiaProposals } from '@/components/home/HomeLumiaProposals';
import { LocalPulseCard } from '@/components/home/LocalPulseCard';
import { NearbyMomentsSection } from '@/components/home/NearbyMomentsSection';
import { AfterMoment, useUnansweredMoment } from '@/components/home/AfterMoment';
import { NextMomentCard } from '@/components/home/NextMomentCard';
import { PendingSuggestionAccess } from '@/components/home/PendingSuggestionAccess';
import { useHomeFriends } from '@/hooks/useHomeFriends';
import { AdCard } from '@/components/ads/AdCard';
import { EmptyState } from '@/components/ui';
import { features, homeDashboardEnabled } from '@/config/features';
import { colors, spacing, typography } from '@/constants/theme';
import { useAccountIdentity } from '@/hooks/useAccountIdentity';
import { useHomeFeed } from '@/hooks/useHomeFeed';
import { useTerritoryGem } from '@/hooks/useTerritoryGem';
import { useTerritoryWeather } from '@/hooks/useTerritoryWeather';
import { useTerritoryOverview } from '@/hooks/useTerritoryOverview';
import { useTerritorySignals } from '@/hooks/useTerritorySignals';
import { rotatePreview } from '@/utils/territory-memory';
import type { TerritoryMemory } from '@/services/territory-signals.service';
import { AnalyticsService } from '@/services/analytics.service';
import { homeFriendContent } from '@/utils/home-friends';
import { haptics } from '@/utils/haptics';
import { type Notebook, buildTerritoryGreeting, nextTerritoryRadius, nearestTerritoryRadius } from '@/utils/territory-activity';
import { CONTRIBUTION_FAB_STACK_SPACE } from '@/utils/contribution-fab';

const LocationGlyph = ({ size = 32 }: { size?: number }) => <BrandIcon name="pin" size={size} />;

export default function HomeScreen() {
  const { layout, owner, save } = useHomeLayout(homeDashboardEnabled);
  return <HomeContent key={owner} layout={layout} userKey={owner} save={save} />;
}

function HomeContent({ layout, userKey, save }: {
  layout?: HomeLayout;
  userKey: string;
  save: (draft: HomeLayout) => Promise<void>;
}) {
  const [dragging, setDragging] = useState(false);
  const [book, setBook] = useState<Notebook | null>(null);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
  const [menu, setMenu] = useState<{ owner: string; mode: 'place' | 'discover' | 'explore' } | null>(null);
  const openSearch = () => router.navigate('/(tabs)/map');
  const territoryEnabled = homeDashboardEnabled;
  const configured: Widget[] = territoryEnabled ? (layout?.order ?? []) : ['nearby', 'next', 'pulse'];
  const feed = useHomeFeed(configured, book);
  const { order, sources, previewDay } = feed;
  const selectBook = (next: Notebook | null) => {
    feed.restoreRadius();
    setBook(next);
    setMenu(null);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  useEffect(() => {
    if (book && book.day < feed.dayKey) setBook(null);
  }, [book, feed.dayKey]);
  const activityEnabled = order.includes('activity');
  useReportHomeReady((!territoryEnabled || !!layout) && feed.startupReady);
  const startTiming = useHomeTiming(
    !feed.refreshing && (!territoryEnabled || !!layout) && (!sources.pool || !feed.poolLoading),
  );
  const setRadius = (radiusKm: number) => {
    feed.restoreRadius();
    if (book) setBook({ ...book, radiusKm });
    else feed.setBrowseRadius(radiusKm);
  };
  const [sceneVisible, setSceneVisible] = useState(true);
  const viewport = useRef({ top: 0, height: 0, content: 0, sceneTop: 0, sceneHeight: 0, visible: true });
  const updateVisibility = () => {
    const v = viewport.current;
    if (!v.height || !v.sceneHeight) return;
    const visible =
      v.top < v.sceneTop + Math.min(v.sceneHeight, LANDSCAPE_HEIGHT) && v.top + v.height > v.sceneTop;
    if (v.visible !== visible) {
      v.visible = visible;
      setSceneVisible(visible);
    }
  };
  const territory = useTerritoryOverview({
    enabled: territoryEnabled && (sources.overview || order.includes('publications')),
    previewDay: book?.day,
    snapped: feed.snappedCenter,
    cellKey: feed.territoryCellKey,
    radiusKm: feed.browseRadiusKm,
    userKey: feed.profile?.id || 'guest',
  });
  const todayIds = React.useMemo(() => territory.overview ? visibleEventIds(territory.overview.ids.today, feed.hiddenIds) : undefined,
    [territory.overview, feed.hiddenIds]);
  const dated = useNotebookEvents(previewDay && sources.radar ? todayIds : undefined);
  const conditions = useTerritoryWeather(
    territoryEnabled && !previewDay ? feed.snappedCenter : null,
    feed.now,
  );
  const gemEnabled = territoryEnabled && sources.gem && Boolean(feed.profile?.id);
  const gem = useTerritoryGem({
    enabled: gemEnabled,
    userKey: feed.profile?.id ?? 'guest',
    center: feed.snappedCenter,
    radiusKm: feed.browseRadiusKm,
    now: feed.now,
  });
  const signals = useTerritorySignals({
    albumEnabled: features.eventAlbum,
    userKey: feed.profile?.id ?? 'guest',
    now: feed.now,
    enabled: territoryEnabled && sources.album,
    center: feed.snappedCenter,
    radiusKm: feed.browseRadiusKm,
  });
  const visibleMemories = signals.memories.filter((memory) => !feed.hiddenIds.has(memory.eventId));
  const publicationOwner = useAuthStore(s => s.session?.user.id);
  const [publications, setPublications] = useState<PublicationSelection | null>(null);
  const latest = useLatestPublications(
    order.includes('publications') ? feed.browseCenter : null,
    feed.browseRadiusKm, feed.now, feed.refreshing, publicationOwner ?? 'guest', feed.hiddenIds,
  );
  const latestIds = latest.rows.slice(0, PAGE_SIZE).map(row => row.id);
  const largerRadius = nextTerritoryRadius(feed.browseRadiusKm);
  const widenPublications = largerRadius ? () => setRadius(largerRadius) : undefined;
  const requireAccount = () => router.push('/auth/login' as never);
  const trackPublications = (metric: string, count: number) =>
    AnalyticsService.track('home_new_discoveries_opened', { metric, count });
  const showPublications = () => {
    trackPublications('publication_list', latest.rows.length);
    feed.openPublications();
  };
  const featured = [
    ...latestIds,
    ...(sources.radar ? feed.rankedEvents.map((e) => e.id) : []),
    feed.nextEvent?.id,
    gem.event && !feed.hiddenIds.has(gem.event.id) ? gem.event.id : undefined,
  ].filter((id): id is string => !!id);
  const friends = useHomeFriends(
    sources.social ? feed.profile?.id : undefined,
    [...featured, ...feed.poolEvents.map((e) => e.id)],
    visibleMemories.map((m) => m.authorId).filter(Boolean),
  );
  const [previewOffset, setPreviewOffset] = useState(0);
  useFocusEffect(
    React.useCallback(() => {
      return () => setPreviewOffset((n) => n + 1);
    }, []),
  );
  const { rows, preview } = homeFriendContent(
    friends.activity,
    visibleMemories,
    feed.poolEvents,
    featured,
    feed.now.getTime(),
  );
  const seenTerritory = useRef('');
  const seenIndex = useRef('');
  const seenGem = useRef('');
  const seenMemories = useRef('');
  const { accountKind } = useAccountIdentity();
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
    if (book || !territoryEnabled || !feed.territorySource || !feed.territoryCellKey) return;
    const signature = `${feed.territorySource}:${feed.territoryCellKey}:${feed.browseRadiusKm}`;
    if (seenTerritory.current === signature) return;
    const first = seenTerritory.current === '';
    seenTerritory.current = signature;
    if (first) return;
    AnalyticsService.track('home_territory_changed', {
      source: feed.territorySource,
      radius_bucket: nearestTerritoryRadius(feed.browseRadiusKm),
    });
  }, [book, feed.browseRadiusKm, feed.territoryCellKey, feed.territorySource, territoryEnabled]);

  useEffect(() => {
    const overview = territory.overview;
    if (!activityEnabled || !territoryEnabled || !overview || !feed.territoryCellKey) return;
    const signature = `${feed.territoryCellKey}:${feed.browseRadiusKm}:${overview.reliability}:${overview.index ?? 'none'}`;
    if (seenIndex.current === signature) return;
    seenIndex.current = signature;
    const radiusBucket = nearestTerritoryRadius(feed.browseRadiusKm);
    AnalyticsService.track('home_module_impression', { module: 'territory', radius_bucket: radiusBucket });
    AnalyticsService.track(
      'local_activity_index_viewed',
      overview.reliability === 'ok'
        ? { reliability: 'ok', index: overview.index ?? 0, radius_bucket: radiusBucket }
        : { reliability: 'insufficient', radius_bucket: radiusBucket },
    );
  }, [feed.browseRadiusKm, feed.territoryCellKey, territory.overview, territoryEnabled, activityEnabled]);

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
    if (!visibleMemories.length || !feed.territoryCellKey) return;
    const bucket = nearestTerritoryRadius(feed.browseRadiusKm);
    const signature = `${feed.territoryCellKey}:${bucket}:memories`;
    if (seenMemories.current === signature) return;
    seenMemories.current = signature;
    AnalyticsService.track('home_module_impression', {
      module: 'territory_memories',
      radius_bucket: bucket,
    });
  }, [feed.browseRadiusKm, feed.territoryCellKey, visibleMemories.length]);

  const openMemory = (memory: TerritoryMemory) => {
    AnalyticsService.track('local_memory_opened', { event_id: memory.eventId });
    const target =
      memory.kind === 'photo' ? 'postId=' + encodeURIComponent(memory.viewKey) : 'commentId=' + memory.postId;
    router.push(`/events/${memory.eventId}/album?${target}` as never);
  };
  const widerRadius = feed.wider?.radius;
  const territoryLabel = territoryEnabled && feed.browseCenter ? feed.zoneLabel : null;

  const overview = territory.overview;
  const schedule = useHomeSchedule(
    sources.schedule ? feed.browseCenter : null,
    feed.browseRadiusKm,
    order,
    feed.now,
    previewDay,
  );
  const metricTile = (id: Exclude<ScheduleMetric, 'recent'>) => {
    if (!feed.browseCenter) return null;
    const name =
      previewDay && id === 'today'
        ? 'Sorties prévues'
        : previewDay && id === 'free'
          ? 'Sorties gratuites'
          : widgetRegistry[id].name;
    return (
      <ScheduleTile
        name={name}
        ids={schedule.ids?.[id]?.filter((key) => !feed.hiddenIds.has(key))}
        error={schedule.error}
        onRetry={schedule.refresh}
        onEmpty={() => router.navigate({ pathname: '/(tabs)/map', params: { criteria: 'open' } })}
        onOpen={(ids) => {
          AnalyticsService.track('territory_metric_clicked', { metric: id, count: ids.length });
          feed.openExactEvents(
            ids,
            id === 'today' || id === 'free' || id === 'afternoon' || id === 'now'
              ? 'today'
              : id,
          );
        }}
      />
    );
  };
  const recent = useUnansweredMoment(feed.profile?.id || '', feed.recentMoment);
  const [answered, setAnswered] = useState<string>();
  const upcoming = feed.nextEvent && (
    <NextMomentCard
      event={feed.nextEvent}
      distanceLabel={feed.distanceLabelFor(feed.nextEvent)}
      hearted={feed.isHearted(feed.nextEvent.id)}
      pending={feed.pendingHearts.has(feed.nextEvent.id)}
      onPress={() => feed.openEvent(feed.nextEvent!)}
      onToggleHeart={() => {
        if (feed.nextEvent) void feed.toggleHeart(feed.nextEvent);
      }}
      onOpenAgenda={feed.openAgenda}
    />
  );
  const nextCard = recent && recent.id !== answered && feed.profile?.id ? (
    <View style={{ gap: 14 }}>
      <AfterMoment key={recent.id} owner={feed.profile.id} event={recent} onDone={() => setAnswered(recent.id)} />
      {upcoming}
    </View>
  ) : upcoming;
  const nearbyCard = feed.browseCenter && (
    <NearbyMomentsSection
      dated={!!previewDay}
      radar={territoryEnabled}
      hints={friends.activity.hints}
      slot={feed.slot}
      events={previewDay ? dated.events : feed.rankedEvents}
      totalCount={previewDay ? (todayIds?.length ?? 0) : feed.slotCount}
      complete={previewDay ? !overview?.truncated.today : feed.complete}
      loading={previewDay ? territory.loading || dated.loading : feed.poolLoading}
      error={previewDay ? territory.error || dated.error : feed.poolError}
      zoneLabel={feed.zoneLabel}
      radiusKm={feed.browseRadiusKm}
      onRadiusChange={setRadius}
      reasonFor={feed.reasonFor}
      pendingHearts={feed.pendingHearts}
      onRetry={previewDay ? (territory.error ? territory.refresh : dated.retry) : feed.retry}
      distanceLabelFor={feed.distanceLabelFor}
      isHearted={feed.isHearted}
      canWiden={widerRadius != null}
      widerCount={feed.wider?.count}
      alternative={feed.alternative}
      widerRadius={widerRadius}
      showNextDays={false}
      onSlotChange={feed.setSlot}
      onPressEvent={feed.openEvent}
      onToggleHeart={(event) => void feed.toggleHeart(event)}
      onOpenMap={feed.openMapForSlot}
      onWiden={() => {
        if (widerRadius != null) {
          if (book) setRadius(widerRadius);
          else feed.expand(widerRadius);
        }
      }}
      onNextDays={feed.showNextDays}
    />
  );
  const gemCard = gem.gem && !(gem.event && feed.hiddenIds.has(gem.event.id)) && (gem.gem.status === 'sealed' || gem.event) && (
    <DailyGemCard
      key={gem.key}
      radiusKm={gem.gem.radiusKm}
      event={gem.gem.status === 'revealed' ? gem.event : null}
      revealing={gem.revealing}
      hint={gem.event ? friends.activity.hints[gem.event.id] : undefined}
      distanceLabel={gem.event ? feed.distanceLabelFor(gem.event) : null}
      onReveal={() => {
        haptics.light();
        return gem.reveal().then((result) => {
          if (!result) {
            Alert.alert(
              'Pépite indisponible',
              'Impossible d’afficher cette sortie. Réessaie dans un instant.',
            );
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
  );
  const activityCard = feed.snappedCenter && (
    <TerritoryActivitySection
      dated={!!previewDay}
      conditions={conditions}
      visible={sceneVisible}
      overview={territory.overview}
      loading={territory.loading}
      error={territory.error}
      radiusKm={feed.browseRadiusKm}
      onWiden={setRadius}
      onRetry={() => {
        void territory.refresh();
      }}
      onOpenInfo={() => {
        AnalyticsService.track('local_activity_info_opened', {
          reliability: territory.overview?.reliability ?? 'insufficient',
        });
      }}
    />
  );
  const lifeCard = (memories: boolean) => (
    <TerritoryLifeSection
      key={JSON.stringify([feed.profile?.id, feed.territoryCellKey, feed.browseRadiusKm])}
      memories={visibleMemories}
      memoryError={memories && signals.memoryError}
      onRetry={signals.retryMemories}
      userId={feed.profile?.id}
      loadMore={signals.nextMemories}
      onChanged={() => {
        void signals.refresh();
      }}
      rows={memories ? [] : rows}
      preview={memories ? rotatePreview(preview, previewOffset) : []}
      friendIds={friends.activity.authors}
      onOpenMemory={openMemory}
      onOpenSocial={(id) => {
        const event = feed.poolEvents.find((item) => item.id === id);
        if (event) feed.openEvent(event);
      }}
    />
  );

  const shortcuts = {
    onSearch: () => setMenu({ owner: userKey, mode: 'discover' }),
    onSettings: () => router.push('/settings/home' as never),
  };
  const intro = (
    <View style={styles.intro}>
      <TerritoryIntro
        context={book ? 'En exploration' : feed.territorySource === 'gps' ? 'Autour de moi' : 'Mon territoire'}
        label={territoryLabel}
        radiusKm={feed.browseRadiusKm}
        onRadius={setRadius}
        {...shortcuts}
        onChoosePlace={() => setMenu({ owner: userKey, mode: book ? 'explore' : 'place' })}
        onUseMyPosition={
          !book && (feed.territorySource === 'manual' || feed.territorySource === 'profile')
            ? () => {
                feed.useMyPosition();
                if (!feed.deviceLocated) void feed.requestPermission();
              }
            : undefined
        }
      />
      {feed.expanded && (
        <HomeMapAction
          variant="textOnly"
          label="Rétablir mon rayon"
          accessibilityLabel="Rétablir mon rayon"
          onPress={feed.restoreRadius}
        />
      )}
    </View>
  );
  const lumia = accountKind !== 'professionnel' && (
    <HomeLumiaProposals compact={territoryEnabled} onPress={feed.openProposals} />
  );
  const pulse = feed.pulse && (
    <LocalPulseCard pulse={feed.pulse} complete={feed.complete} onExplore={feed.openPulse} />
  );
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
        />
        {book && (
          <TerritoryNotebook
            book={book}
            onEdit={() => setMenu({ owner: userKey, mode: 'explore' })}
            onClose={() => selectBook(null)}
          />
        )}
      </View>
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.content}
        scrollEnabled={!dragging}
        removeClippedSubviews={false}
        onContentSizeChange={(_, height) => { viewport.current.content = height; }}
        scrollEventThrottle={16}
        onLayout={(event) => {
          viewport.current.height = event.nativeEvent.layout.height;
          updateVisibility();
        }}
        onScroll={
          territoryEnabled
            ? (event) => {
                viewport.current.top = event.nativeEvent.contentOffset.y;
                updateVisibility();
              }
            : undefined
        }
        refreshControl={
          <RefreshControl
            refreshing={feed.refreshing}
            onRefresh={() => {
              startTiming('refresh');
              schedule.refresh();
              void feed.refresh();
              void territory.refresh();
              void gem.refresh();
              void signals.refresh();
              friends.refresh();
            }}
            tintColor={colors.brand.secondary}
          />
        }
      >
        <View style={[styles.stack, territoryEnabled && styles.territoryStack]}>
          {territoryEnabled && layout && (
            <View style={styles.welcome}>
              <Text accessibilityRole="header" style={styles.greeting}>
                {previewDay ? 'Au programme' : buildTerritoryGreeting(feed.profile?.display_name, feed.now)}
              </Text>
              {!order.includes('intro') && <HomeShortcuts {...shortcuts} />}
            </View>
          )}
          {!territoryEnabled && <ContextualHero hero={feed.hero} />}
          {!feed.browseCenter && (
            <EmptyState
              icon={LocationGlyph}
              title={feed.locationLoading ? 'Choisis ton point de départ' : 'Où as-tu envie de sortir ?'}
              subtitle="Explore autour de ta position ou choisis une commune."
              ctaLabel="Rechercher un lieu"
              onCtaPress={() => setMenu({ owner: userKey, mode: 'place' })}
              secondaryCtaLabel={feed.locationLoading ? undefined : 'Utiliser ma position'}
              onSecondaryCtaPress={feed.requestPermission}
            />
          )}
          {territoryEnabled ? (
            !layout ? (
              <Text style={styles.loading}>Chargement de ton accueil…</Text>
            ) : (
              <HomeDashboard
                key={userKey}
                order={order}
                scroll={scroll}
                viewport={viewport}
                onDragging={setDragging}
                onReorder={previewDay ? undefined : (next) => save({ ...layout, custom: true, order: next })}
                onActivityBounds={(y, height) => {
                  viewport.current.sceneTop = y;
                  viewport.current.sceneHeight = height;
                  updateVisibility();
                }}
                slots={{
                  intro,
                  publications: feed.browseCenter ? (
                    <HideMomentProvider user={publicationOwner} guest={requireAccount}
                      onHidden={() => trackPublications('publication_hidden', 1)}>
                      <LatestTerritoryEvents
                        key={JSON.stringify([feed.territoryCellKey, feed.browseRadiusKm])}
                        ready={latest.ready} rows={latest.rows} now={feed.now} since={territory.since}
                        isHearted={feed.isHearted} onAll={showPublications} widen={widenPublications}
                        error={latest.error} onRetry={latest.retry}
                        onSelect={(events, index, remaining) => {
                          trackPublications('publication_open', index + 1);
                          setPublications({ events, index, remaining, userId: publicationOwner });
                        }}
                      />
                    </HideMomentProvider>
                  ) : null,
                  lumia,
                  pulse,
                  now: metricTile('now'),
                  afternoon: metricTile('afternoon'),
                  tonight: metricTile('tonight'),
                  tomorrow: metricTile('tomorrow'),
                  weekend: metricTile('weekend'),
                  memories: visibleMemories.length || signals.memoryError ? lifeCard(true) : null,
                  today: metricTile('today'),
                  free: metricTile('free'),
                  next: nextCard,
                  gem: gemCard,
                  nearby: nearbyCard,
                  weather:
                    conditions.weather !== 'unknown' && feed.browseCenter ? (
                      <HomeWeatherBadge
                        conditions={conditions}
                        dashboard
                        compact={false}
                        paused={false}
                        place={territoryLabel}
                      />
                    ) : null,
                  activity: activityCard,
                  friends: rows.length ? lifeCard(false) : null,
                }}
              />
            )
          ) : (
            <>
              {nextCard}
              {nearbyCard}
            </>
          )}
          <PendingSuggestionAccess />
          {/* Keep the discovery sequence together, then separate it from community content. */}
          {features.ads &&
          feed.browseCenter &&
          !feed.poolLoading &&
          !feed.poolError &&
          feed.rankedEvents.length > 0 ? (
            <AdCard slotId="home" inset />
          ) : null}
          {!territoryEnabled && (
            <>
              {pulse}
              {lumia}
            </>
          )}
        </View>
      </ScrollView>
      {menu?.owner === userKey && (
        <HomeSearchMenu
          mode={menu.mode}
          initialDay={book?.day}
          onExplore={selectBook}
          onSearch={() => {
            setMenu(null);
            router.navigate({ pathname: '/(tabs)/map', params: { criteria: 'open', focus: '' } } as never);
          }}
          initial={{
            center: menu.mode !== 'place' || feed.territorySource === 'manual' ? feed.browseCenter : null,
            label: territoryLabel || feed.zoneLabel,
            radiusKm: feed.browseRadiusKm,
          }}
          onClose={() => setMenu(null)}
          onSelect={(place) => {
            feed.restoreRadius();
            feed.setHomePlace(place);
            setMenu(null);
            scroll.current?.scrollTo({ y: 0, animated: false });
          }}
        />
      )}
      {publications && publications.userId === publicationOwner && (
        <PublicationViewer
          selection={publications}
          onAll={showPublications}
          onWiden={widenPublications}
          onLumia={lumia ? feed.openProposals : undefined}
          hidden={feed.hiddenIds}
          hints={friends.activity.hints}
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
  loading: { ...typography.body, padding: spacing.md, color: colors.brand.text },
  container: {
    flex: 1,
    backgroundColor: colors.brand.page,
  },
  content: {
    paddingBottom: spacing.xl * 3 + CONTRIBUTION_FAB_STACK_SPACE,
    gap: spacing.md,
  },
  welcome: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.l, gap: 4 },
  greeting: { ...typography.h2, flex: 1, fontSize: 26, lineHeight: 32, color: colors.brand.text },
  intro: { gap: spacing.xs },
  territoryStack: { gap: spacing.md },
  stack: {
    gap: spacing.lg,
  },
});
