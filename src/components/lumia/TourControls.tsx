import { TourTap } from './TourTap';
import React, { useEffect, useState } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { DiscoveryEventCard } from '@/components/search/DiscoveryEventCard';
import { MapDiscoveryEventCard } from '@/components/search/MapDiscoveryEventCard';
import { Tag } from 'lucide-react-native';
import { DateIcon, LocationIcon } from '@/components/ui/ActionIcons';
import { SlidingSegmentedControl } from '@/components/ui/SlidingSegmentedControl';
import { dateTabs, sectionStyles as section, SearchPill, SearchTimeChoices, SearchViewSwitch } from '@/components/search/SearchControls';
import { isCategoryVisualSlug } from '@/constants/category-visuals';
import { CATEGORY_MAP_MARKER_ASSETS } from '@/constants/map-marker-assets';
import { colors, typography } from '@/constants/theme';
import type { EventWithCreator } from '@/types/database';

export type DemoAccount = {
  personal: boolean;
  dashboard: boolean;
  chat: boolean;
  name?: string;
  avatarUrl?: string | null;
};

type Motion = { clock: Animated.Value; still: boolean };
const noop = () => {};

export function SearchDemo({ clock, still, views, event }: Motion & {
  views: boolean;
  event: EventWithCreator;
}) {
  const [selected, setSelected] = useState(still);
  useEffect(() => {
    if (still) return;
    const timer = setTimeout(() => setSelected(true), views ? 1300 : 2280);
    return () => clearTimeout(timer);
  }, [still, views]);

  return (
    <View style={styles.stack}>
      <View style={styles.row}>
        <SearchPill compact label="Fontoy · 25 km" active onPress={noop} />
        {views && (
          <View>
            <SearchViewSwitch listMode={!selected} onChange={noop} />
            {!still && <View style={styles.mapTarget}><TourTap clock={clock} start={680} /></View>}
          </View>
        )}
        {!views && !still && <View style={styles.searchTarget}><TourTap clock={clock} start={180} /></View>}
      </View>
      {views ? (
        <ViewTransition clock={clock} still={still} event={event} />
      ) : (
        <Animated.View style={[styles.surface, { opacity: clock.interpolate({
          inputRange: [730, 1150], outputRange: [0, 1], extrapolate: 'clamp',
        }) }]}>
          <Text style={styles.title}>Rechercher un événement</Text>
          <View style={section.card}>
            <View style={section.cardHeader}>
              <View style={section.cardTitleRow}>
                <LocationIcon size={18} color={colors.brand.textSecondary} />
                <Text style={section.cardTitle}>Où</Text>
              </View>
              <Text style={section.cardSummary}>Fontoy · 25 km</Text>
            </View>
          </View>
          <View style={[section.card, section.cardActive]}>
            <View style={[section.cardHeader, section.cardTitleRow, { justifyContent: 'flex-start' }]}>
              <DateIcon size={18} color={colors.brand.textSecondary} />
              <Text style={[section.cardTitle, { fontSize: 23 }]}>Quand</Text>
            </View>
            <View style={section.cardContent}>
              <SlidingSegmentedControl options={dateTabs} value="periods" onChange={noop} />
              <SearchTimeChoices value={selected ? 'tomorrow' : 'today'} onChange={noop} />
              {!still && <View style={styles.dateTap}><TourTap clock={clock} start={1690} /></View>}
            </View>
          </View>
          <View style={section.card}>
            <View style={[section.cardHeader, section.cardTitleRow, { justifyContent: 'flex-start' }]}>
              <Tag size={18} color={colors.brand.textSecondary} />
              <Text style={section.cardTitle}>Quoi</Text>
            </View>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

// Mount both views together so the bundled map is decoded before the switch.
function ViewTransition({ clock, still, event }: Motion & { event: EventWithCreator }) {
  const card = { event, distance: '800 m', liked: false, onOpen: noop, onToggleHeart: noop, onShare: noop };
  const marker = isCategoryVisualSlug(event.category) ? CATEGORY_MAP_MARKER_ASSETS[event.category] : null;
  const reveal = clock.interpolate({
    inputRange: [1160, 1570], outputRange: [0, 1], extrapolate: 'clamp',
  });
  const lift = clock.interpolate({
    inputRange: [2220, 2690], outputRange: [0, 1], extrapolate: 'clamp',
  });
  return (
    <View style={styles.result}>
      {!still && (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: Animated.subtract(1, reveal) }]}>
          <DiscoveryEventCard {...card} />
        </Animated.View>
      )}
      <Animated.View style={{ opacity: still ? 1 : reveal }}>
        <View style={styles.map}>
          <Image
            testID="lumia-fontoy-map"
            source={require('../../../assets/images/onboarding/tour-fontoy.png')}
            resizeMode="contain"
            style={StyleSheet.absoluteFill}
          />
          {marker && (
            <Animated.Image source={marker.source} style={[styles.pin, !still && {
              transform: [{ scale: clock.interpolate({
                inputRange: [1580, 1940, 2160, 2400], outputRange: [1, 1.18, 1, 1.06], extrapolate: 'clamp',
              }) }],
            }]} />
          )}
          {!still && <View style={styles.pinTarget}><TourTap clock={clock} start={1730} /></View>}
        </View>
        <Animated.View style={[styles.sheet, !still && {
          opacity: lift, transform: [{ translateY: clock.interpolate({
            inputRange: [2220, 2690], outputRange: [65, 0], extrapolate: 'clamp',
          }) }],
        }]}>
          <MapDiscoveryEventCard {...card} variant="row" />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  surface: { paddingTop: 6 },
  title: { ...typography.h4, color: colors.brand.ink, marginBottom: 16 },
  dateTap: { position: 'absolute', top: 109, left: 121, width: 2, height: 2 },
  result: { height: 380, overflow: 'hidden' },
  // Keep the entire snapshot visible, including the Mapbox and OpenStreetMap credits.
  map: { width: '100%', aspectRatio: 360 / 190, alignItems: 'center' },
  pin: { position: 'absolute', width: 44, height: 52, bottom: '48%' },
  pinTarget: { position: 'absolute', width: 44, height: 44, bottom: '50%' },
  sheet: { padding: 12, marginTop: 8, backgroundColor: colors.brand.surface, borderRadius: 18 },
  mapTarget: { position: 'absolute', right: 0, height: 44, width: 44 },
  searchTarget: { position: 'absolute', left: 0, height: 44, width: 44 },
});
