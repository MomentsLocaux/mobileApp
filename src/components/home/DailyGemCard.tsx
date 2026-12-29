import { WidgetArt } from './WidgetArt';
import { homeAction } from './home-action-styles';
import type { FriendHint } from '@/utils/home-friends';
import { FriendHintLine } from './FriendHintLine';
import React, { useEffect, useRef, useState } from 'react';
import { Animated as Motion, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { GemGift } from './GemGift';
import { GemReveal } from './GemReveal';
import { Info, Sparkles } from 'lucide-react-native';
import { DateIcon, LocationIcon } from '@/components/ui/ActionIcons';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { colors, spacing, typography } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import type { EventWithCreator } from '@/types/database';
import { getEventImageUrls, getEventLocationLabel } from '@/utils/event-card-display';
import { getEventCardDateStamp } from '@/utils/event-card-meta';
import { TerritoryInfoModal } from './TerritoryInfoModal';

type Props = {
  hint?: FriendHint;
  event: EventWithCreator | null;
  revealing: boolean;
  onReveal: () => Promise<boolean>;
  onOpen: (event: EventWithCreator) => void;
  distanceLabel: string | null;
  radiusKm: number;
};

const cream = '#FBF8EF';

function GemExplanation({ radiusKm }: Pick<Props, 'radiusKm'>) {
  return (
    <>
      <View style={styles.summary}>
        <Text style={styles.body}>
          On ne tire pas au sort. On classe les sorties en cours ou prévues dans les 14 prochains jours, dans un rayon de {radiusKm} km. La première devient ta pépite.
        </Text>
      </View>
      <Text style={styles.heading}>Qu’est-ce qui fait la différence ?</Text>
      <Text style={styles.body}>
        Les sorties proches, insolites ou publiées ces 7 derniers jours ont un avantage. On favorise aussi les catégories absentes de tes 7 dernières pépites.
      </Text>
      <Text style={styles.body}>
        Pour te surprendre, on donne moins de poids aux sorties que tu as déjà aimées, mises en favoris ou marquées comme intéressantes.
      </Text>
      <Text style={styles.heading}>Par exemple</Text>
      <Text style={styles.body}>
        Un atelier de poterie près de chez toi, publié hier, peut passer devant un concert que tu as déjà aimé.
      </Text>
      <Text style={styles.note}>
        En cas d’égalité, on départage les sorties selon le jour et la zone. À lieu et rayon identiques, ta pépite reste la même toute la journée, sauf si elle devient indisponible.
      </Text>
    </>
  );
}

function RevealedGem({ hint, event, distanceLabel, onOpen }: Pick<Props, 'hint' | 'distanceLabel' | 'onOpen'> & { event: EventWithCreator }) {
  const reduceMotion = useReduceMotion();
  const [failed, setFailed] = useState<string | null>(null);
  const cover = getEventImageUrls(event)[0];
  const stamp = getEventCardDateStamp(event);
  const when = stamp.kind === 'time'
    ? [stamp.primary, stamp.secondary].filter(Boolean).join(' · ')
    : stamp.label;
  const place = [getEventLocationLabel(event), distanceLabel].filter(Boolean).join(' · ');

  return (
    <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(280)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={['Pépite du jour', event.title, place, when, hint?.label, 'Voir la sortie'].filter(Boolean).join('. ')}
        onPress={() => onOpen(event)}
        style={({ pressed }) => [styles.opened, pressed && styles.pressed]}
      >
        {cover && cover !== failed ? (
          <EventCoverImage uri={cover} recyclingKey={`${event.id}:${cover}`} variant="list"
            style={styles.cover} onError={() => setFailed(cover)} />
        ) : (
          <View style={[styles.cover, styles.fallback]}><Sparkles size={36} color="#A16A00" /></View>
        )}
        <View style={styles.copy}>
          <View style={styles.kicker}>
            <Sparkles color="#B67900" size={16} />
            <Text style={styles.kickerLabel}>Pépite du jour</Text>
          </View>
          <Text style={styles.eventTitle} numberOfLines={2}>{event.title}</Text>
          <FriendHintLine hint={hint} />
          {place ? <View style={styles.line}>
            <LocationIcon size={14} color={colors.brand.textSecondary} />
            <Text style={styles.meta} numberOfLines={1}>{place}</Text>
          </View> : null}
          {when ? <View style={styles.line}>
            <DateIcon size={14} color={colors.brand.textSecondary} />
            <Text style={styles.meta} numberOfLines={2}>{when}</Text>
          </View> : null}
          <Text style={styles.link}>Voir la sortie</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function DailyGemCard({ hint, event, revealing, onReveal, onOpen, distanceLabel, radiusKm }: Props) {
  const [infoOpen, setInfoOpen] = useState(false);
  const [opening, setOpening] = useState(false);
  const lock = useRef(false);
  const reduced = useReduceMotion(true);
  const breathe = useRef(new Motion.Value(0)).current;
  useEffect(() => {
    if (event || opening || reduced || infoOpen) return;
    const cycle = Motion.loop(Motion.sequence([1, 0].map(toValue =>
      Motion.timing(breathe, { toValue, duration: 1250, useNativeDriver: true, isInteraction: false }),
    )), { iterations: 3 });
    cycle.start();
    return () => { cycle.stop(); breathe.setValue(0); };
  }, [breathe, event, infoOpen, opening, reduced]);
  const start = async () => {
    if (lock.current || revealing || event) return;
    lock.current = true;
    setOpening(true);
    try {
      if (!await onReveal()) setOpening(false);
    } finally {
      lock.current = false;
    }
  };
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 360;
  const stacked = (width - 32) / fontScale < 255;

  return (
    <View style={[styles.card, event && styles.white]}>
      {event ? (
        <RevealedGem hint={hint} event={event} distanceLabel={distanceLabel} onOpen={onOpen} />
      ) : (
        <View style={[styles.sealed, stacked && styles.stacked]}>
          <WidgetArt id="gem" mode="header" />
          <Pressable style={[styles.art, stacked && styles.stackedArt]} accessible={false} disabled={revealing} onPress={start}>
            <Motion.View style={[StyleSheet.absoluteFill, {
              transform: [{ scale: breathe.interpolate({ inputRange: [0,1], outputRange: [1,1.055] }) }],
            }]}><GemGift /></Motion.View>
          </Pressable>
          <View style={[styles.copy, styles.sealedCopy, stacked && styles.stackedCopy]}>
            <Text style={[styles.title, compact && styles.smallTitle]} accessibilityRole="header">Pépite du jour</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={revealing ? 'Révélation en cours' : 'Révéler la pépite'}
              accessibilityState={{ disabled: revealing, busy: revealing }}
              disabled={revealing}
              onPress={start}
              style={({ pressed }) => [styles.button, homeAction.raised, (pressed || revealing) && homeAction.pressed]}
            >
              <Text style={[styles.buttonLabel, compact && styles.smallLabel]}>{revealing ? 'Révélation…' : 'Révéler la pépite'}</Text>
              <Sparkles size={16} color={colors.brand.onAccent} />
            </Pressable>
          </View>
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Comment est choisie ta pépite ?"
        onPress={() => setInfoOpen(true)}
        style={styles.info}
      >
        <Info size={19} color={colors.brand.textSecondary} />
      </Pressable>
      {opening && <GemReveal event={event} distanceLabel={distanceLabel} onOpen={onOpen}
        onClose={() => setOpening(false)} reduced={reduced} />}
      <TerritoryInfoModal visible={infoOpen} title="Comment est choisie ta pépite ?" onClose={() => setInfoOpen(false)}>
        <GemExplanation radiusKm={radiusKm} />
      </TerritoryInfoModal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: spacing.l, backgroundColor: cream, borderRadius: 20 },
  white: { backgroundColor: 'transparent', marginHorizontal: spacing.l },
  sealed: { flexDirection: 'row', alignItems: 'center', overflow: 'hidden', borderRadius: 24 },
  art: { width: '35%', maxWidth: 146, aspectRatio: 1, justifyContent: 'center', alignItems: 'center' },
  stacked: { flexDirection: 'column', paddingTop: spacing.sm },
  stackedArt: { width: 120 },
  stackedCopy: { flex: 0, paddingLeft: spacing.md, alignSelf: 'stretch' },
  copy: { flex: 1, gap: 5 },
  sealedCopy: { paddingVertical: spacing.md, paddingRight: spacing.md, paddingLeft: 4 },
  title: { ...typography.h4, fontFamily: typography.h2.fontFamily, fontWeight: '700', color: colors.brand.text, letterSpacing: -0.5, paddingRight: 26 },
  smallTitle: { ...typography.h6 },
  button: {
    marginTop: 4, minHeight: 44, borderRadius: 24, backgroundColor: colors.brand.secondary,
    paddingHorizontal: spacing.sm, paddingVertical: 6, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  pressed: { opacity: 0.72 },
  buttonLabel: { ...typography.label, color: colors.brand.onAccent, flexShrink: 1, textAlign: 'center' },
  smallLabel: { fontSize: 13 },
  info: { position: 'absolute', top: 4, right: 2, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  opened: { flexDirection: 'row', padding: 10, gap: 12 },
  cover: { width: '35%', minHeight: 132, borderRadius: 16, backgroundColor: cream },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  kicker: { flexDirection: 'row', gap: 4, alignItems: 'center', paddingRight: 34, minHeight: 26 },
  kickerLabel: { ...typography.caption, color: '#805400', fontWeight: '700', flexShrink: 1 },
  eventTitle: { ...typography.h5, color: colors.brand.text },
  line: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  meta: { ...typography.caption, color: colors.brand.text, flexShrink: 1 },
  link: { ...typography.label, textDecorationLine: 'underline', color: colors.primary[800], flexShrink: 1 },
  summary: { backgroundColor: cream, padding: 12, borderRadius: 16 },
  heading: { ...typography.h6, color: colors.brand.text },
  body: { ...typography.bodySmall, color: colors.brand.text },
  note: { ...typography.caption, color: colors.brand.textSecondary },
});
