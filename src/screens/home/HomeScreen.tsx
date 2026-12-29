import { useHomeTiming } from '@/hooks/useHomeTiming';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, Text, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { BrandIcon } from '@/components/ui/BrandIcon';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GuestGateModal } from '@/components/auth/GuestGateModal';
import { ContextualHero } from '@/components/home/ContextualHero';
import { HomeSearchMenu } from '@/components/home/HomeSearchMenu';
import { HomeMapAction } from '@/components/home/HomeMapAction';
import { useHomeLayout } from '@/store/homeLayoutStore';
import { DailyIndicators, DiscoveryChallenge } from '@/components/home/HomeDiscoveryWidgets';
import { homeSources, widgetRegistry, type Widget } from '@/utils/home-preferences';
import { HomeDashboard } from '@/components/home/HomeDashboard';
import { HomeWeatherBadge } from '@/components/home/HomeWeatherBadge';
import { HomeHeader } from '@/components/home/HomeHeader';
import { HomeShortcuts, TerritoryIntro } from '@/components/home/TerritoryIntro';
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
import { useHomeFriends } from '@/hooks/useHomeFriends';
import { AdCard } from '@/components/ads/AdCard';
import { EmptyState } from '@/components/ui';
import { features, homeDashboardEnabled } from '@/config/features';
import { colors, spacing, typography } from '@/constants/theme';
import { useLumiaTourTarget } from '@/hooks/useLumiaTourTarget';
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
import {
  buildTerritoryGreeting,
  nearestTerritoryRadius,
  formatTerritoryCount,
} from '@/utils/territory-activity';
import { CONTRIBUTION_FAB_STACK_SPACE } from '@/utils/contribution-fab';

const LocationGlyph = ({ size = 32 }: { size?: number }) => <BrandIcon name="pin" size={size} />;

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
  const [menu, setMenu] = useState<{ owner: string; mode: 'place' | 'discover' } | null>(null);
  const openSearch = () => router.navigate('/(tabs)/map');
  const territoryEnabled = homeDashboardEnabled;
  const { layout, owner: userKey } = useHomeLayout(territoryEnabled);
  const order: Widget[] = territoryEnabled ? (layout?.order ?? []) : ['nearby', 'next', 'pulse'];
  const sources = homeSources(order);
  const activityEnabled = order.includes('activity');
  const feed = useHomeFeed(sources);
  const startTiming = useHomeTiming(
    !feed.refreshing && (!territoryEnabled || !!layout) && (!sources.pool || !feed.poolLoading),
  );
  const setRadius = (radiusKm: number) => {
    feed.restoreRadius();
    feed.setBrowseRadius(radiusKm);
  };
  const [sceneVisible, setSceneVisible] = useState(true);
  const viewport = useRef({ top: 0, height: 0, sceneTop: 0, sceneHeight: 0, visible: true });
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
    enabled: territoryEnabled && sources.overview,
    snapped: feed.snappedCenter,
    cellKey: feed.territoryCellKey,
    radiusKm: feed.browseRadiusKm,
    userKey: feed.profile?.id || 'guest',
  });
  const conditions = useTerritoryWeather(territoryEnabled ? feed.snappedCenter : null, feed.now);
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
  const latestIds = [
    ...new Set([...(territory.overview?.ids.recent ?? []), ...(territory.overview?.ids.sinceVisit ?? [])]),
  ].slice(0, 8);
  const featured = [
    ...latestIds,
    ...(sources.radar ? feed.rankedEvents.map((e) => e.id) : []),
    feed.nextEvent?.id,
    gem.event?.id,
  ].filter((id): id is string => !!id);
  const friends = useHomeFriends(
    sources.social ? feed.profile?.id : undefined,
    [...featured, ...feed.poolEvents.map((e) => e.id)],
    signals.memories.map((m) => m.authorId).filter(Boolean),
  );
  const [previewOffset, setPreviewOffset] = useState(0);
  useFocusEffect(
    React.useCallback(() => {
      return () => setPreviewOffset((n) => n + 1);
    }, []),
  );
  const { rows, preview } = homeFriendContent(
    friends.activity,
    signals.memories,
    feed.poolEvents,
    featured,
    feed.now.getTime(),
  );
  const seenTerritory = useRef('');
  const seenIndex = useRef('');
  const seenGem = useRef('');
  const seenMemories = useRef('');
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

  const openMemory = (memory: TerritoryMemory) => {
    AnalyticsService.track('local_memory_opened', { event_id: memory.eventId });
    const target =
      memory.kind === 'photo' ? 'postId=' + encodeURIComponent(memory.viewKey) : 'commentId=' + memory.postId;
    router.push(`/events/${memory.eventId}/album?${target}` as never);
  };
  const widerRadius = feed.wider?.radius;
  const territoryLabel = territoryEnabled && feed.browseCenter ? feed.zoneLabel : null;

  const overview = territory.overview;
  const metricTile = (id: 'today' | 'free' | 'recent') => {
    if (!feed.browseCenter) return null;
    const label = overview
      ? formatTerritoryCount(overview.counts[id], overview.truncated[id])
      : territory.error
        ? 'Réessayer'
        : '…';
    return (
      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => [styles.metric, pressed && { opacity: 0.75 }]}
        accessibilityLabel={widgetRegistry[id].name + ' · ' + label}
        disabled={overview ? !overview.ids[id].length : !territory.error}
        onPress={() => {
          if (!overview) {
            void territory.refresh();
            return;
          }
          AnalyticsService.track('territory_metric_clicked', { metric: id, count: overview.counts[id] });
          feed.openExactEvents(overview.ids[id], id === 'recent' ? null : 'today');
        }}
      >
        <Text style={!overview && territory.error ? styles.caption : styles.value}>{label}</Text>
        <Text style={styles.caption}>{widgetRegistry[id].name}</Text>
      </Pressable>
    );
  };
  const sinceCard = territory.overview && (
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
  );
  const nextCard = feed.nextEvent && (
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
  const nearbyCard = feed.browseCenter && (
    <NearbyMomentsSection
      radar={territoryEnabled}
      hints={friends.activity.hints}
      slot={feed.slot}
      events={feed.rankedEvents}
      totalCount={feed.slotCount}
      complete={feed.complete}
      loading={feed.poolLoading}
      error={feed.poolError}
      zoneLabel={feed.zoneLabel}
      radiusKm={feed.browseRadiusKm}
      onRadiusChange={setRadius}
      reasonFor={feed.reasonFor}
      pendingHearts={feed.pendingHearts}
      onRetry={feed.retry}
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
        if (widerRadius != null) feed.expand(widerRadius);
      }}
      onNextDays={feed.showNextDays}
    />
  );
  const gemCard = gem.gem && (gem.gem.status === 'sealed' || gem.event) && (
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
      memories={signals.memories}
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
        greeting={buildTerritoryGreeting(feed.profile?.display_name, feed.now)}
        label={territoryLabel}
        radiusKm={feed.browseRadiusKm}
        onRadius={setRadius}
        {...shortcuts}
        onChoosePlace={() => setMenu({ owner: userKey, mode: 'place' })}
        onUseMyPosition={
          feed.territorySource === 'manual' || feed.territorySource === 'profile'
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
          conditions={conditions}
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
          {territoryEnabled && layout && !order.includes('intro') && (
            <View style={styles.shortcuts}>
              <HomeShortcuts {...shortcuts} />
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
                slots={{
                  intro,
                  lumia,
                  pulse,
                  indicators: feed.browseCenter && <DailyIndicators feed={feed} />,
                  challenges: feed.poolEvents.length > 0 && <DiscoveryChallenge feed={feed} />,
                  memories: signals.memories.length || signals.memoryError ? lifeCard(true) : null,
                  today: metricTile('today'),
                  free: metricTile('free'),
                  recent: metricTile('recent'),
                  since: territory.since && overview && overview.counts.sinceVisit > 0 ? sinceCard : null,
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
          userKey={userKey}
          onSearch={() => {
            setMenu(null);
            router.navigate({ pathname: '/(tabs)/map', params: { criteria: 'open', focus: '' } } as never);
          }}
          onEvent={(event) => {
            setMenu(null);
            feed.openEvent(event);
          }}
          onResults={(ids, book) => {
            setMenu(null);
            feed.openExactEvents(ids, null, book);
          }}
          initial={{
            center: menu.mode === 'discover' || feed.territorySource === 'manual' ? feed.browseCenter : null,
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
  metric: { flex: 1, justifyContent: 'flex-end', padding: spacing.md, paddingTop: 50 },
  value: { ...typography.h2, fontSize: 34, lineHeight: 43, color: colors.brand.surface },
  caption: { ...typography.label, color: colors.brand.surface },
  container: {
    flex: 1,
    backgroundColor: colors.brand.page,
  },
  content: {
    paddingBottom: spacing.xl * 3 + CONTRIBUTION_FAB_STACK_SPACE,
    gap: spacing.md,
  },
  shortcuts: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: spacing.l, gap: 4 },
  intro: { gap: spacing.xs },
  territoryStack: { gap: spacing.md },
  stack: {
    gap: spacing.lg,
  },
});
