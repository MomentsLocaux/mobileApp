import { TourTap } from './TourTap';
import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { TourAgenda, agendaTabs, FollowedProfile } from './TourAgenda';
import { SearchDemo, type DemoAccount } from './TourControls';
import { TerritoryIntro } from '@/components/home/TerritoryIntro';
import { dashboardTileStyle } from '@/components/home/HomeDashboard';
import { ScheduleTile } from '@/components/home/HomeDiscoveryWidgets';
import { HomeLayoutEditor } from '@/components/home/HomeLayoutEditor';
import { WidgetArt } from '@/components/home/WidgetArt';
import { MomentOutline } from '@/components/search/useMomentPress';
import { DiscoveryEventCard, discoveryPhotoStyle } from '@/components/search/DiscoveryEventCard';
import { HideActionLabel, hideActionStyles } from '@/components/search/HideMoment';
import { getCategoryColor, getCategoryLabel } from '@/constants/categories';
import { tourStillFrame, type LumiaTourStepId } from '@/constants/lumiaTour';
import { buildTerritoryGreeting } from '@/utils/territory-activity';
import { PublicationThumbnail } from '@/components/home/PublicationThumbnail';
import { HomeHeader } from '@/components/home/HomeHeader';
import { ProfileTabIcon } from '@/components/navigation/AccountControls';
import { BrandIcon } from '@/components/ui/BrandIcon';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SearchPill, SearchViewSwitch } from '@/components/search/SearchControls';
import { Menu, Profile, Chat, Inbox, Reveal } from './TourDestinations';
import { colors, typography } from '@/constants/theme';
import { ProposalCardContent, ProposalStamp, proposalCardStyles as card } from '@/screens/proposals/ProposalSwipeDeck';
import type { EventWithCreator } from '@/types/database';
import { presetLayout, widgetRegistry } from '@/utils/home-preferences';

const noop = () => {};
const anchor = { label: 'Fontoy', latitude: 49.35, longitude: 6.002 };
const examples = [
  ['Jazz au jardin', 'fetes-animations', require('../../../assets/images/onboarding/fetes-animations.jpg')],
  ['Marché des artisans', 'marches-artisanat', require('../../../assets/images/onboarding/marches-artisanat.jpg')],
  ['Balade au grand air', 'nature-bienetre', require('../../../assets/images/onboarding/nature-bienetre.jpg')],
] as const;

// Presentation only. Never put examples in a store, a route or an event fetch.
function exampleEvents() {
  return examples.map(([title, category, source], index) => {
    const date = new Date();
    date.setDate(date.getDate() + index + 1);
    date.setHours(18, 30, 0, 0);
    return {
      id: 'lumia-demo-' + index, title, category, city: anchor.label,
      latitude: 49.357, longitude: anchor.longitude, is_free: true,
      starts_at: date.toISOString(), status: 'published', visibility: 'public',
      cover_url: typeof source === 'string' ? source : Image.resolveAssetSource(source).uri,
    } as EventWithCreator;
  });
}
const getCategories = () => new Map(examples.map(([, slug], position) => [
  slug, { slug, position, id: slug, label: getCategoryLabel(slug), icon: null, color: null },
]));

type Clock = Animated.Value;
function track(clock: Clock | Animated.AnimatedInterpolation<number | string>, inputRange: number[], outputRange: number[]) {
  return clock.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
}

function Tiles({ time }: { time: Clock }) {
  const clock = track(time, [2050, 3950], [0, 1900]);
  const offset = track(clock, [650, 1440], [0, 174]);
  return (
    <View style={styles.grid}>
      {(['now', 'tonight', 'weekend', 'free'] as const).map((id, i) => (
        <Animated.View key={id} style={[dashboardTileStyle, styles.tile, i < 2 && {
          zIndex: 2 - i,
          transform: [
            { translateX: i ? Animated.multiply(offset, -1) : offset },
            { scale: track(clock, [0, 450, 1400, 1700], [1, i ? .94 : 1.08, i ? .94 : 1.08, 1]) },
          ],
        }]}>
          <WidgetArt id={id} />
          <ScheduleTile name={widgetRegistry[id].name} ids={Array(4 + i * 3).fill(id)}
            error={false} onRetry={noop} onOpen={noop} />
          {!i && <TourTap clock={clock} start={0} duration={1610} />}
        </Animated.View>
      ))}
    </View>
  );
}

function Deck({ clock, events }: { clock: Clock; events: EventWithCreator[] }) {
  const categories = useMemo(getCategories, []);
  return (
    <View style={styles.deck}>
      {events.map((event, i) => {
        const start = 470 + i * 1230;
        const sign = i ? -1 : 1;
        const hold = track(clock, [3100, 3550, 4150, 4450], [0, 1, 1, 0]);
        const decision = i ? 'pass' : 'like';
        return (
          <Animated.View key={event.id} style={[card.card, StyleSheet.absoluteFill, {
            zIndex: 3 - i, elevation: 3 - i,
            transform: [
              { translateX: i === 2 ? 0 : track(clock, [start, start + 630, start + 900], [0, sign * 110, sign * 540]) },
              { rotate: i === 2 ? '0deg' : clock.interpolate({ inputRange: [start, start + 900],
                outputRange: ['0deg', sign * 12 + 'deg'], extrapolate: 'clamp' }) },
            ],
          }]}>
            <ProposalCardContent event={event} anchor={anchor} categoryMap={categories} />
            {i === 2 ? (
              <>
                <Animated.View style={[card.outline, { borderColor: getCategoryColor(event.category || ''), opacity: hold }]} />
                <TourTap clock={clock} start={3100} duration={1350} />
              </>
            ) : (
              <Animated.View style={[card.stamp, card[decision], { opacity: track(clock, [start, start + 450], [0, 1]) }]}>
                <ProposalStamp decision={decision} />
              </Animated.View>
            )}
          </Animated.View>
        );
      })}
    </View>
  );
}

function Presets({ clock, still }: { clock: Clock; still: boolean }) {
  const [selected, setSelected] = useState(still);
  useEffect(() => {
    if (still) return;
    const timer = setTimeout(() => setSelected(true), 2440);
    return () => clearTimeout(timer);
  }, [still]);
  return (
    <View style={{ flex: 1 }}>
      <HomeLayoutEditor preview initial={presetLayout(selected ? 'explorer' : 'territory')} close={noop} save={async () => {}} />
      {!still && <TourTap clock={clock} start={1870} style={{ left: '68%', top: 169 }} />}
    </View>
  );
}

function ExampleCard({ id, event, clock, still }: {
  id: LumiaTourStepId; event: EventWithCreator; clock: Clock; still: boolean;
}) {
  const [active, setActive] = useState(still);
  useEffect(() => {
    if (still) return;
    const timer = setTimeout(() => setActive(true), 1050);
    return () => clearTimeout(timer);
  }, [still]);
  const swipe = id === 'hideEvent';
  const x = track(clock, [500, 1290, 2360, 2810], [0, -hideActionStyles.width, -hideActionStyles.width, 0]);
  return (
    <View style={swipe && styles.clip}>
      {swipe && <Animated.View style={[hideActionStyles.action, styles.hide, { opacity: track(clock, [500, 1100, 2360, 2810], [0, 1, 1, 0]) }]}>
        <View style={hideActionStyles.hide}><HideActionLabel /></View>
      </Animated.View>}
      <Animated.View style={{ transform: [{ translateX: swipe ? x : 0 }] }}>
        <DiscoveryEventCard event={event} distance="800 m" onOpen={noop} liked={!swipe && active}
          onShare={noop} onToggleHeart={noop} />
        {!swipe && !still && <TourTap clock={clock} start={500} style={{ left: 338, top: 30 }} />}
        {swipe && <View style={[discoveryPhotoStyle, styles.media]}>
          <MomentOutline categoryColor={getCategoryColor(event.category || '')}
            radius={discoveryPhotoStyle.borderRadius} opacity={track(clock, [2940, 3390, 3650, 3780], [0, 1, 1, 0])} />
        </View>}
        {swipe && !still && <>
          <TourTap clock={clock} start={0} duration={1510} style={{ top: 128 }} />
          <TourTap clock={clock} start={2940} duration={1110} style={{ top: 128 }} />
        </>}
      </Animated.View>
    </View>
  );
}

type Scene = DemoAccount & { id: LumiaTourStepId; clock: Clock; still: boolean; events: EventWithCreator[] };

function Home({ id, dashboard, chat, avatarUrl, name, clock, still, events }: Scene) {
  const [idle] = useState(() => new Animated.Value(0));
  const move = id === 'home' && dashboard;
  const focus = id === 'headerChat' || id === 'headerProfile' || id === 'headerNotifications' ? id : undefined;
  return <>
    <HomeHeader territoryMode={dashboard} showLumia={chat} avatarUrl={avatarUrl} displayName={name}
      greeting={name ? 'Bonjour ' + name + ' !' : 'Bonjour !'} unreadNotifications={2}
      onSubmitSearch={noop} onPressProfile={noop} onPressLumia={noop} onPressNotifications={noop}
      demoFocus={focus} cue={!still && <TourTap clock={clock} />} />
    <View style={styles.main}>
      <Animated.View style={[styles.content, move && { transform: [{ translateY: track(clock, [1050, 1870], [0, -145]) }] }]}>
        {dashboard && <Text style={styles.greeting}>{buildTerritoryGreeting(name, new Date())}</Text>}
        {dashboard && <View>
          <TerritoryIntro context="Mon territoire" label={anchor.label} radiusKm={25} onRadius={noop} onChoosePlace={noop} onSearch={noop} onSettings={noop} />
          {id === 'widgets' && !still && <View style={styles.gear}><TourTap clock={clock} /></View>}
        </View>}
        <Text style={styles.heading}>Quoi de neuf ?</Text>
        <View style={styles.strip}>
          {events.map(event => <PublicationThumbnail key={event.id} event={event}
            color={getCategoryColor(event.category || '')} fresh seen={false} liked={false} />)}
        </View>
        {dashboard && <View style={{ alignSelf: 'center' }}><Tiles time={move ? clock : idle} /></View>}
        <DiscoveryEventCard event={events[0]} distance="800 m" onOpen={noop} liked={false} onShare={noop} onToggleHeart={noop} />
      </Animated.View>
    </View>
  </>;
}

function Tabs({ id, personal, avatarUrl, name, clock, still }: Scene) {
  const icons = personal ? ['home','proposals','search','calendar'] as const : ['home','search'] as const;
  const current = agendaTabs[id] ? 'calendar' : id === 'proposals' ? 'proposals'
    : ['map','searchViews','like','hideEvent'].includes(id) ? 'search' : 'home';
  return <View style={styles.tabs}>
    {icons.map(icon => <View key={icon} style={[styles.tab, current === icon && styles.active]}>
      <BrandIcon name={icon} size={26} active={current === icon} />
      {current === icon && <Text style={styles.tabLabel}>{{ home: 'Accueil', proposals: 'Envies', search: 'Explorer', calendar: 'Agenda' }[icon]}</Text>}
      {id === 'like' && icon === 'calendar' && !still && <TourTap clock={clock} start={1580} />}
    </View>)}
    <View style={styles.tab}>
      <ProfileTabIcon avatarUrl={avatarUrl} name={name} size={26} unreadNotifications={2} />
      <Text style={styles.tabLabel}>Menu</Text>
      {id === 'menu' && !still && <TourTap clock={clock} start={160} />}
    </View>
  </View>;
}

function Screen(scene: Scene) {
  const { id, clock, still, events } = scene;
  const tab = agendaTabs[id];
  if (tab) return <>
    <ScreenHeader title="Mon agenda" style={{ paddingTop: 0 }} />
    <TourAgenda tab={tab} clock={clock} still={still} liked={events[0]} hidden={events[1]} />
  </>;
  if (id === 'proposals') return <View style={styles.content}>
    <Text style={card.eyebrow}>TES PROPOSITIONS</Text>
    <Text style={card.headerTitle}>À toi de jouer</Text>
    <Deck events={events} clock={clock} />
    <Text style={card.instruction}>← Passer · Appui long pour masquer · Aimer →</Text>
  </View>;
  if (id === 'map' || id === 'searchViews') return <View style={styles.content}>
    <SearchDemo views={id === 'searchViews'} event={events[0]} clock={clock} still={still} />
  </View>;
  if (id === 'like' || id === 'hideEvent') return <View style={styles.content}>
    <View style={styles.strip}>
      <SearchPill compact label="Fontoy · 25 km" active onPress={noop} />
      <SearchViewSwitch listMode onChange={noop} />
    </View>
    <ExampleCard id={id} event={events[id === 'like' ? 0 : 1]} clock={clock} still={still} />
    <DiscoveryEventCard event={events[2]} distance="1 km" onOpen={noop} liked={false} onShare={noop} onToggleHeart={noop} />
  </View>;
  return <Home {...scene} />;
}

export function TourDemo({ id, still, height, width, ...account }: DemoAccount & {
  id: LumiaTourStepId; still: boolean; height: number; width: number;
}) {
  const events = useMemo(exampleEvents, []);
  const [clock] = useState(() => new Animated.Value(still ? tourStillFrame(id) : 0));
  useEffect(() => {
    if (still) return;
    const animation = Animated.timing(clock, { toValue: 5100, duration: 5100, easing: t => t, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [clock, still]);
  const scene = { ...account, id, clock, still, events };
  const scale = Math.min((width - 10) / 416, (height - 12) / 746);
  // Briefly frame the gesture on compact screens, then show the whole phone again.
  const atTop = id.startsWith('header') || id === 'widgets' || id === 'like' || !!agendaTabs[id];
  const focus = scale < .5 && !still && (atTop || id === 'menu')
    ? track(clock, [100, 430, 960, 1480], [0, 1, 1, 0]) : 0;
  const zoom = Animated.add(Animated.multiply(focus, .38 * scale), scale);
  const pan = Animated.multiply(focus, (atTop ? 1 : -1) * 140 * scale);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[styles.stage, { height }]}>
      <Animated.View style={[styles.phone, { transform: [{ translateY: pan }, { scale: zoom }] }]} testID={'lumia-phone-' + id}>
        <View style={styles.speaker} />
        <View style={styles.main}>
          <View style={styles.main}><Screen {...scene} /></View>
          <Tabs {...scene} />
          {id === 'agendaFollowing' && !still && <Reveal clock={clock} at={2120}><FollowedProfile /></Reveal>}
          {id === 'menu' && <Menu {...scene} />}
          {id === 'headerProfile' && <Profile {...scene} />}
          {id === 'headerNotifications' && <Inbox clock={clock} />}
          {id === 'headerChat' && <Chat clock={clock} still={still} />}
          {id === 'widgets' && <Reveal clock={clock}>
            <Presets clock={clock} still={still} />
          </Reveal>}
          {id === 'like' && !still && <Reveal clock={clock} at={2280}>
            <View style={styles.main}><Screen {...scene} id="agendaMoments" still /></View>
            <Tabs {...scene} id="agendaMoments" />
          </Reveal>}
        </View>
        <View style={styles.handle} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  phone: { width: 416, height: 746, flexShrink: 0, borderRadius: 48, borderWidth: 8, borderColor: colors.brand.ink,
    backgroundColor: colors.brand.page, shadowColor: colors.brand.ink, shadowOpacity: .19, shadowRadius: 12, elevation: 5 },
  main: { flex: 1, overflow: 'hidden' },
  speaker: { alignSelf: 'center', marginVertical: 10, width: 88, height: 12, borderRadius: 8, backgroundColor: colors.brand.ink },
  handle: { alignSelf: 'center', marginVertical: 9, width: 114, height: 5, borderRadius: 4, backgroundColor: colors.brand.ink },
  strip: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  heading: { ...typography.h4, color: colors.brand.ink },
  content: { padding: 16, gap: 14 },
  greeting: { ...typography.h2, fontSize: 26, lineHeight: 32, color: colors.brand.text },
  gear: { position: 'absolute', right: 40, top: 23, width: 1, height: 1 },
  tabs: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 9, borderTopWidth: 1, borderColor: colors.brand.line },
  tabLabel: { fontSize: 11, fontWeight: '600', color: colors.brand.forest },
  tab: { alignItems: 'center', justifyContent: 'center', width: 50, height: 44, borderRadius: 24 },
  active: { backgroundColor: colors.brand.surfaceMuted },
  stage: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  deck: { height: 432, width: 310, alignSelf: 'center' },
  grid: { width: 340, height: 284, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flex: 0, flexBasis: 166, width: 166, height: 138 },
  media: { position: 'absolute', top: 0 },
  clip: { overflow: 'hidden' },
  hide: { position: 'absolute', right: 0, top: 0, bottom: 0 },
});
