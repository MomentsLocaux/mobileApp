import React, { useMemo, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, Images, Sparkles } from 'lucide-react-native';
import { DateIcon, LocationIcon } from '@/components/ui/ActionIcons';
import { EventPhotoActions, PHOTO_ACTIONS_INSET } from '@/components/events/EventPhotoActions';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { DiscoveryEventCard } from '@/components/search/DiscoveryEventCard';
import { CancelledMoment } from './CancelledMoment';
import { features } from '@/config/features';
import { colors, shadows, spacing, typography } from '@/constants/theme';
import type { EventWithCreator as Moment } from '@/types/database';
import { buildPersonalAgenda } from '@/utils/agenda';
import { formatEventAlbumCountdown } from '@/utils/event-album-lifecycle';
import { getEventImageUrls, getEventLocationLabel } from '@/utils/event-card-display';
import { isEventLive, isEventPast } from '@/utils/event-status';
import { CONTRIBUTION_FAB_STACK_SPACE } from '@/utils/contribution-fab';

const labels = { planned: 'À venir', past: 'Passés', lived: 'Vécus', albums: 'Albums' };
type Section = keyof typeof labels;
const empty = {
  planned: 'Ajoute une sortie à tes favoris pour retrouver ici ton prochain moment.',
  past: 'Tes sorties enregistrées apparaîtront ici une fois terminées.',
  lived: 'Dans « Passés », touche « J’y étais » pour garder un souvenir de tes sorties.',
  albums: 'Les albums de tes sorties à venir et passées apparaîtront ici.',
};

type Props = {
  events: Moment[];
  heartedIds: ReadonlySet<string>;
  pendingIds: ReadonlySet<string>;
  onShare: (event: Moment) => void;
  onToggleHeart: (event: Moment) => void;
  livedIds: ReadonlySet<string>;
  now: Date;
  filtered: boolean;
  refreshing: boolean;
  saving: boolean;
  onRefresh: () => void;
  onOpen: (event: Moment) => void;
  onAlbum: (event: Moment) => void;
  onCalendar: (event: Moment) => void;
  onMark: (event: Moment) => void;
  onRemove: (event: Moment) => void;
  onExplore: () => void;
  onFilters: () => void;
};

function Cover({ event }: { event: Moment }) {
  const uri = getEventImageUrls(event)[0];
  const [failed, setFailed] = useState<string>();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.placeholder]}>
      {uri && failed !== uri ? (
        <EventCoverImage uri={uri} recyclingKey={event.id + uri} variant="list"
          style={StyleSheet.absoluteFill} onError={() => setFailed(uri)} />
      ) : (
        <Image source={require('../../../assets/images/home/territory-gauge-landscape-v2.png')}
          accessible={false} resizeMode="cover" style={styles.landscape} />
      )}
    </View>
  );
}

function dateLabel(event: Moment) {
  return new Date(event.starts_at).toLocaleString('fr-FR', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function AlbumButton({ event, onAlbum }: Pick<Props, 'onAlbum'> & { event: Moment }) {
  if (!features.eventAlbum) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={'Voir l’album de ' + event.title}
      onPress={() => onAlbum(event)} style={({ pressed }) => [styles.pill, styles.leaf, pressed && styles.pressed]}>
      <Images size={17} color={colors.brand.onAccent} />
      <Text style={styles.action}>Album</Text>
    </Pressable>
  );
}

export function NextMoment({ event, photoActions, now, onOpen, onAlbum, onCalendar }: Pick<Props, 'now' | 'onOpen' | 'onAlbum' | 'onCalendar'> & { event: Moment; photoActions: React.ReactNode }) {
  const place = [...new Set([event.venue_name?.trim(), getEventLocationLabel(event)].filter(Boolean))].join(' · ');
  return (
    <View style={styles.hero}>
      <Pressable accessibilityRole="button" onPress={() => onOpen(event)}
        style={({ pressed }) => [styles.photo, pressed && styles.pressed]}>
        <Cover event={event} />
        <LinearGradient colors={['transparent', 'rgba(12,35,26,0.60)', 'rgba(12,35,26,0.94)']} style={StyleSheet.absoluteFill} />
        <View style={styles.countdownSlot}>
          <View style={styles.countdown}>
            <Sparkles size={15} color={colors.brand.ink} />
            <Text style={styles.action}>{formatEventAlbumCountdown(event, now)}</Text>
          </View>
        </View>
        <View style={styles.heroCopy}>
          <Text style={styles.eyebrow}>Ton prochain moment</Text>
          <Text style={styles.heroTitle} numberOfLines={3}>{event.title}</Text>
        </View>
      </Pressable>
      {photoActions}
      <View style={styles.heroFooter}>
        <View style={styles.line}>
          <DateIcon size={16} color={colors.brand.ink} />
          <Text style={styles.date}>{dateLabel(event)}</Text>
        </View>
        {!!place && <View style={styles.line}>
          <LocationIcon size={16} color={colors.brand.textSecondary} />
          <Text style={styles.meta} numberOfLines={2}>{place}</Text>
        </View>}
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" accessibilityLabel="Voir ce moment dans le calendrier" onPress={() => onCalendar(event)}
            style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
            <Text style={styles.action}>Calendrier</Text>
          </Pressable>
          <AlbumButton event={event} onAlbum={onAlbum} />
        </View>
      </View>
    </View>
  );
}

export function MomentSections({ section, groups, setSection }: {
  section: Section;
  groups: ReturnType<typeof buildPersonalAgenda>;
  setSection: (section: Section) => void;
}) {
  return (
    <View style={styles.tabs}>
      {(Object.keys(labels) as Section[]).map(key => {
        if (key === 'albums' && !features.eventAlbum) return null;
        const selected = key === section;
        return (
          <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected }}
            accessibilityLabel={labels[key] + ', ' + groups[key].length}
            onPress={() => setSection(key)}
            style={({ pressed }) => [styles.tab, selected && styles.selected, pressed && styles.pressed]}>
            <Text style={styles.number}>{groups[key].length}</Text>
            <Text style={[styles.caption, selected && styles.dark]}>{labels[key]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function AgendaMoments(props: Props) {
  const { events, now, livedIds, onOpen, onAlbum, onMark, saving, filtered } = props;
  const [section, setSection] = useState<Section>('planned');
  const groups = useMemo(() => buildPersonalAgenda(events, livedIds, now), [events, livedIds, now]);
  const next = section === 'planned' ? groups.next : null;
  const albumMode = section === 'albums';
  const items = next ? groups.planned.filter(event => event.id !== next.id) : groups[section];
  const photoActions = (event: Moment) => (
    <EventPhotoActions event={event} liked={props.heartedIds.has(event.id)} pending={props.pendingIds.has(event.id)}
      onShare={props.onShare} onToggleHeart={props.onToggleHeart} />
  );
  const hasCancellations = section === 'planned' && groups.cancelled.length > 0;
  return (
    <View style={styles.container}>
      <MomentSections section={section} groups={groups} setSection={setSection} />
      <FlatList key={section} data={items} keyExtractor={item => item.id}
        refreshing={props.refreshing} onRefresh={props.onRefresh}
        contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}
        ListHeaderComponent={<>
          {next && <NextMoment photoActions={photoActions(next)} event={next} now={now} onOpen={onOpen} onAlbum={onAlbum} onCalendar={props.onCalendar} />}
          {section === 'planned' && groups.cancelled.map(event => (
            <CancelledMoment key={event.id} event={event} onOpen={onOpen} onRemove={() => props.onRemove(event)} />
          ))}
          {(section === 'past' || section === 'lived') &&
            <Text style={styles.note}>« J’y étais » est privé et enregistré sur cet appareil.</Text>}
          {next && items.length > 0 && <Text accessibilityRole="header" style={styles.heading}>Tes autres moments</Text>}
        </>}
        ListEmptyComponent={next || hasCancellations ? null : (
          <View style={styles.empty}>
            <Sparkles size={30} color={colors.brand.secondary} />
            <Text style={styles.message}>{filtered ? 'Aucun moment ne correspond à ces filtres.' : empty[section]}</Text>
            <Pressable accessibilityRole="button"
              onPress={filtered ? props.onFilters : section === 'lived' ? () => setSection('past') : props.onExplore}
              style={({ pressed }) => [styles.pill, styles.leaf, pressed && styles.pressed]}>
              <Text style={styles.action}>{filtered ? 'Modifier les filtres' : section === 'lived' ? 'Voir mes moments passés' : 'Explorer la carte'}</Text>
            </Pressable>
          </View>
        )}
        renderItem={({ item }) => {
          const past = isEventPast(item, now);
          const marked = livedIds.has(item.id);
          const status = past ? (marked ? 'Vécu' : 'Passé') : isEventLive(item, now) ? 'En cours' : 'À venir';
          return (
            <View style={styles.card}>
              <DiscoveryEventCard
                event={item}
                photoActions={photoActions(item)}
                onOpen={albumMode ? onAlbum : onOpen}
                agendaStatus={albumMode ? 'Album · ' + status : status}
                action={!albumMode && features.eventAlbum ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={'Voir l’album de ' + item.title}
                    onPress={() => onAlbum(item)} style={({ pressed }) => [styles.album, pressed && styles.pressed]}>
                    <Images size={18} color={colors.brand.ink} />
                    <Text style={styles.action}>Album</Text>
                  </Pressable>
                ) : null}
              />
              {!albumMode && past && <View style={styles.actions}>
                <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: marked, disabled: saving }}
                  accessibilityLabel={'J’y étais · ' + item.title} disabled={saving} onPress={() => onMark(item)}
                  style={({ pressed }) => [styles.pill, marked && styles.selected, pressed && styles.pressed]}>
                  {marked && <Check size={16} color={colors.brand.ink} />}
                  <Text style={styles.action}>J’y étais</Text>
                </Pressable>
              </View>}
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: spacing.sm },
  tabs: { flexDirection: 'row', gap: 6, paddingVertical: 4 },
  tab: { flex: 1, minHeight: 62, paddingVertical: 7, justifyContent: 'center', alignItems: 'center',
    borderRadius: 18, backgroundColor: colors.brand.surface, borderWidth: 1, borderColor: colors.brand.line },
  selected: { backgroundColor: colors.brand.surfaceMuted, borderColor: colors.brand.secondary },
  number: { ...typography.h4, color: colors.brand.ink },
  caption: { ...typography.caption, color: colors.brand.textSecondary, textAlign: 'center' },
  dark: { color: colors.brand.ink, fontWeight: '700' },
  list: { paddingBottom: CONTRIBUTION_FAB_STACK_SPACE + spacing.xxl, paddingTop: 4 },
  hero: { borderRadius: 24, backgroundColor: colors.brand.surface, marginBottom: 16, ...shadows.md },
  photo: { borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden', minHeight: 200,
    padding: 16, gap: 48, justifyContent: 'space-between' },
  landscape: { width: '100%', height: '100%', backgroundColor: colors.brand.surfaceMuted },
  placeholder: { backgroundColor: colors.brand.ink, justifyContent: 'center', alignItems: 'center' },
  countdownSlot: { paddingRight: PHOTO_ACTIONS_INSET - 16 },
  countdown: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5,
    borderRadius: 20, backgroundColor: colors.brand.page, paddingHorizontal: 12, paddingVertical: 6 },
  heroCopy: { gap: 4 },
  eyebrow: { ...typography.label, color: colors.brand.page },
  heroTitle: { ...typography.h3, color: colors.brand.page },
  heroFooter: { padding: 16, gap: 6 },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  pill: { minHeight: 44, paddingHorizontal: 14, gap: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderRadius: 24, backgroundColor: colors.brand.surfaceMuted, borderWidth: 1, borderColor: colors.brand.line, ...shadows.sm },
  leaf: { backgroundColor: colors.brand.secondary, borderColor: colors.brand.secondary },
  action: { ...typography.label, color: colors.brand.ink, flexShrink: 1 },
  pressed: { opacity: 0.8, transform: [{ translateY: 2 }], elevation: 0, shadowOpacity: 0 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  date: { ...typography.label, color: colors.brand.text, flexShrink: 1 },
  meta: { ...typography.caption, color: colors.brand.textSecondary, flexShrink: 1 },
  note: { ...typography.bodySmall, color: colors.brand.textSecondary, marginBottom: 14 },
  heading: { ...typography.h5, color: colors.brand.ink, marginBottom: 10 },
  card: { marginBottom: spacing.lg, paddingBottom: spacing.lg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.brand.line },
  album: { minHeight: 44, maxWidth: '36%', borderRadius: 22, paddingHorizontal: 10, flexDirection: 'row', gap: 5,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand.surfaceMuted },
  empty: { gap: 16, alignItems: 'center', paddingHorizontal: 18, paddingVertical: 32 },
  message: { ...typography.body, textAlign: 'center', color: colors.brand.textSecondary },
});
