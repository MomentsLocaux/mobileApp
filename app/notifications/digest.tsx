import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScreenHeader } from '@/components/ui';
import { FavoritesMapView } from '@/components/favorites/FavoritesMapView';
import { borderRadius, colors, spacing, typography } from '@/constants/theme';
import { supabase } from '@/lib/supabase/client';
import { EventsService } from '@/services/events.service';
import { useProposalsStore } from '@/store/proposalsStore';
import { useAuth } from '@/hooks';
import { getHumanizedDate } from '@/utils/event-card-display';
import type { EventWithCreator } from '@/types/database';
import { NavigationOptionsSheet } from '@/components/search/NavigationOptionsSheet';

import {
  digestDeck, digestLabels as labels, resolveDigest, type DigestEntry as Entry, type DigestSnapshot as Snapshot,
} from '@/utils/notification-digest';

type Result = Entry & { event: EventWithCreator };

export default function DigestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const hydrated = useProposalsStore((state) => state.hasHydrated);
  const [results, setResults] = useState<Result[]>([]);
  const [weekly, setWeekly] = useState(false);
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [detail, setDetail] = useState<{ zone: Entry['zone']; mode: 'list' | 'map' }>();
  const [selected, setSelected] = useState<EventWithCreator | null>(null);
  const [nav, setNav] = useState<EventWithCreator | null>(null);

  useEffect(() => {
    let active = true;
    setResults([]);
    setDetail(undefined);
    setSelected(null);
    setNav(null);
    setStatus('loading');
    async function load() {
      if (!user?.id || !id) throw new Error();
      const { data, error } = await supabase.rpc('nv2_digest' as never, { p_id: id } as never);
      if (error || !data) throw new Error();
      const snapshot = data as unknown as Snapshot;
      const events = await EventsService.getEventsByIds(snapshot.items.map((row) => row.id));
      if (!active) return;
      setResults(resolveDigest(snapshot.items, events));
      setWeekly(snapshot.period === 'weekly');
      setStatus('ready');
    }
    void load().catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [id, retry, user?.id]);

  const open = (event: EventWithCreator) => router.push(`/map-event/${event.id}?origin=notification` as never);
  const rows = results.filter((item) => item.zone === detail?.zone);
  const close = () => {
    if (detail) { setDetail(undefined); setSelected(null); }
    else if (router.canGoBack()) router.back();
    else router.replace('/notifications');
  };
  return (
    <View style={styles.page}>
      <ScreenHeader title={detail ? (detail.zone === 'travel' ? 'Autour de moi' : 'Mon territoire') : 'Mon récap'} onBack={close} />
      {status === 'loading' ? <ActivityIndicator color={colors.brand.secondary} />
        : !results.length ? (
          <View style={styles.content}>
            <Text style={styles.text}>{status === 'error' ? 'Impossible de charger ce récap.' : 'Ces moments ne sont plus disponibles.'}</Text>
            <Pressable accessibilityRole="button" onPress={() => setRetry(retry + 1)}><Text style={styles.link}>Réessayer</Text></Pressable>
          </View>
        ) : detail?.mode === 'map' ? (
          <FavoritesMapView events={rows.map((row) => row.event)} currentUserId={user?.id}
            selectedEvent={selected} onSelectEvent={setSelected} onClearSelection={() => setSelected(null)}
            onOpenDetails={open} onNavigate={setNav} />
        ) : detail ? (
          <FlatList data={rows} keyExtractor={(row) => row.id} contentContainerStyle={styles.content}
            renderItem={({ item }) => (
              <Pressable accessibilityRole="button" onPress={() => open(item.event)} style={styles.row}>
                <Text style={styles.link}>{labels[item.bucket]}</Text>
                <Text style={styles.name}>{item.event.title}</Text>
                <Text style={styles.text}>{getHumanizedDate(item.event, { includeTime: true }).startLine} · {item.event.city}</Text>
              </Pressable>
            )} />
        ) : (
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.title}>{weekly ? 'Tes sorties de la semaine' : 'Tes idées de sorties du jour'}</Text>
            {(['travel', 'home'] as const).map((zone) => {
              const items = results.filter((row) => row.zone === zone);
              if (!items.length) return null;
              const review = digestDeck(items);
              return (
                <View key={zone} style={styles.panel}>
                  <Text style={styles.name}>{zone === 'travel' ? 'Autour de moi · 15 km' : 'Mon territoire'}</Text>
                  {(Object.keys(labels) as Entry['bucket'][]).map((bucket) => {
                    const count = items.filter((item) => item.bucket === bucket).length;
                    return count ? <Text style={styles.text} key={bucket}>{labels[bucket]} · {count}</Text> : null;
                  })}
                  <Pressable disabled={!hydrated} accessibilityRole="button" style={styles.button} onPress={() => {
                    useProposalsStore.getState().setPool(review, id);
                    router.push('/(tabs)/proposals');
                  }}>
                    <Text style={styles.action}>Découvrir la sélection ({review.length})</Text>
                  </Pressable>
                  <View style={styles.links}>
                    <Pressable accessibilityRole="button" onPress={() => setDetail({ zone, mode: 'list' })}>
                      <Text style={styles.link}>Toute la liste ({items.length})</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={() => setDetail({ zone, mode: 'map' })}>
                      <Text style={styles.link}>Voir la carte</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </ScrollView>
        )}
      <NavigationOptionsSheet event={nav} visible={!!nav} onClose={() => setNav(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.brand.page },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 64 },
  title: { ...typography.h2, color: colors.brand.text },
  panel: { backgroundColor: colors.brand.surface, padding: spacing.lg, borderRadius: borderRadius.lg, gap: spacing.sm },
  row: { paddingBottom: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.brand.line },
  name: { ...typography.h4, color: colors.brand.text },
  text: { ...typography.body, color: colors.brand.textSecondary },
  button: { marginTop: spacing.sm, backgroundColor: colors.brand.secondary, padding: spacing.md, borderRadius: borderRadius.full },
  action: { ...typography.body, fontWeight: '700', textAlign: 'center', color: colors.brand.onAccent },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.md },
  link: { ...typography.body, paddingVertical: spacing.sm, fontWeight: '600', color: colors.brand.text },
});
