import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { BrandIcon, type BrandIconName } from '@/components/ui/BrandIcon';
import { colors, spacing, typography } from '@/constants/theme';
import { features, homeDashboardEnabled } from '@/config/features';
import { haptics } from '@/utils/haptics';

const counters = [
  { title: 'Sorties du jour', value: 24, icon: 'calendar' },
  { title: 'Gratuites', value: 8, icon: 'sparkles' },
] as const;

function Tip({ icon, title, detail }: { icon: BrandIconName; title: string; detail: string }) {
  return (
    <View style={styles.tip}>
      <BrandIcon name={icon} size={25} active />
      <View style={styles.copy}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>{detail}</Text>
      </View>
    </View>
  );
}

/** Local illustration only. No map SDK, permissions or writes to discovery preferences. */
export function OnboardingPromisesStep({ professional }: { professional: boolean }) {
  const [reverse, setReverse] = useState(false);
  const [map, setMap] = useState(false);
  const [more, setMore] = useState(false);
  const [liked, setLiked] = useState(false);
  return (
    <View style={styles.stack}>
      {homeDashboardEnabled ? (
        <View style={styles.section}>
          <View style={styles.row}>
            <Text style={[styles.heading, styles.grow]} accessibilityRole="header">
              Mon accueil
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Inverser les widgets de l’exemple"
              style={styles.swap}
              onPress={() => {
                haptics.selection();
                setReverse((value) => !value);
              }}
            >
              <BrandIcon name="settings" size={18} />
              <Text style={styles.action}>Inverser</Text>
            </Pressable>
          </View>
          <View style={styles.row} accessibilityLiveRegion="polite">
            {(reverse ? [...counters].reverse() : counters).map((item) => (
              <View key={item.title} style={[styles.tile, item.icon === 'sparkles' && styles.free]}>
                <View style={styles.row}>
                  <Text style={[styles.number, styles.grow]}>{item.value}</Text>
                  <BrandIcon name={item.icon} size={24} active />
                </View>
                <Text style={styles.action}>{item.title}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.body}>
            Parcours « Quoi de neuf ? » pour repérer les nouvelles sorties. Maintiens un widget pour le déplacer ou le retirer. Personnalise ton accueil dans les réglages.
          </Text>
        </View>
      ) : (
        <Tip icon="home" title="Mon accueil" detail="Retrouve les sorties du jour près de chez toi." />
      )}

      <View style={styles.section}>
        <Text style={styles.heading} accessibilityRole="header">
          Recherche
        </Text>
        <View style={styles.switch}>
          {(['Liste', 'Carte'] as const).map((label, index) => {
            const selected = map === Boolean(index);
            return (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[styles.choice, selected && styles.active]}
                onPress={() => {
                  haptics.selection();
                  setMap(index === 1);
                }}
              >
                <BrandIcon name={index ? 'map' : 'search'} size={19} />
                <Text style={styles.action}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.result}>
          {map && (
            <View style={styles.map} accessible accessibilityLabel="Repère du concert sur la carte d’exemple">
              <Svg width="100%" height="100%" viewBox="0 0 320 88" preserveAspectRatio="none">
                <Path d="M0 26L84 42L127 0H0M230 88L288 22L320 39V88" fill={colors.primary[200]} />
                <Path
                  d="M-5 67L96 42L234 70L328 9M58 -6L99 42L72 99M203 -8L162 53L197 98"
                  fill="none"
                  stroke={colors.brand.surface}
                  strokeWidth={8}
                />
              </Svg>
              <View style={styles.pin}>
                <BrandIcon name="pin" size={38} active />
              </View>
            </View>
          )}
          <View style={[styles.row, styles.sample]}>
            {!map && <BrandIcon name="date" size={28} active />}
            <View style={styles.copy}>
              <Text style={styles.title}>Jazz sous les arbres</Text>
              <Text style={styles.body}>Hayange · Ce soir à 19 h 30</Text>
            </View>
            {!professional && (
              <Pressable
                style={styles.like}
                accessibilityRole="button"
                accessibilityLabel={
                  liked
                    ? 'Retirer le concert de l’agenda d’exemple'
                    : 'Ajouter le concert à l’agenda d’exemple'
                }
                accessibilityState={{ selected: liked }}
                onPress={() => {
                  haptics.light();
                  setLiked((value) => !value);
                }}
              >
                <BrandIcon
                  name="heart"
                  size={24}
                  active={liked}
                  fillColor={liked ? colors.brand.error : 'transparent'}
                />
              </Pressable>
            )}
          </View>
        </View>
        <Text style={styles.body}>
          Passe de Liste à Carte en gardant tes filtres. Ta recherche ne change pas la zone de ton accueil.
        </Text>
      </View>

      {!professional && (
        <>
          <View accessibilityLiveRegion="polite">
            <Tip
              icon="calendar"
              title={liked ? 'Ajouté à l’agenda d’exemple' : 'Ton agenda'}
              detail={
                liked
                  ? 'Jazz sous les arbres · Ce soir à 19 h 30'
                  : 'Essaie le cœur sur le concert pour voir où le retrouver.'
              }
            />
          </View>
          <Tip
            icon="proposals"
            title="Propositions"
            detail="Fais glisser une affiche à droite pour aimer ou à gauche pour passer. Touche-la pour ouvrir la fiche."
          />
        </>
      )}
      <Tip
        icon="user"
        title="Profil et réglages"
        detail="Ton portrait en bas à droite ouvre le menu. Tu peux y régler tes alertes et rejouer le tour Lumia."
      />
      <Pressable
        style={styles.swap}
        onPress={() => setMore((value) => !value)}
        accessibilityRole="button"
        accessibilityState={{ expanded: more }}
      >
        <BrandIcon name={more ? 'close' : 'plus'} size={18} />
        <Text style={styles.action}>{more ? 'Replier' : 'Autres repères'}</Text>
      </Pressable>
      {more && (
        <>
          {features.lumiaChat && (
            <Tip
              icon="bulb"
              title="Lumia"
              detail="Touche mon portrait sur l’accueil pour me demander une idée de sortie."
            />
          )}
          {features.socialPeers && (
            <Tip
              icon="users"
              title="Communauté"
              detail="Retrouve tes proches et découvre les sorties qui leur plaisent."
            />
          )}
          {features.eventAlbum && (
            <Tip
              icon="pen"
              title="Souvenirs"
              detail="Retrouve les photos et les commentaires dans l’album du moment."
            />
          )}
          {features.eventSuggest && !professional && (
            <Tip
              icon="plus"
              title="Suggérer un moment"
              detail="Prends une affiche en photo et vérifie les informations avant d’envoyer ta suggestion."
            />
          )}
          <Tip
            icon="flag"
            title="Signaler un problème"
            detail="Tu peux signaler une sortie, un commentaire ou un profil depuis son menu."
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  section: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
  copy: { flex: 1, gap: 3 },
  heading: { ...typography.h4, color: colors.brand.ink },
  title: { ...typography.h6, color: colors.brand.text },
  body: { ...typography.bodySmall, color: colors.brand.textSecondary },
  action: { ...typography.label, color: colors.brand.ink, flexShrink: 1 },
  number: { ...typography.h2, color: colors.brand.ink },
  swap: { flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 48, paddingHorizontal: spacing.sm },
  tile: {
    flex: 1,
    alignSelf: 'stretch',
    backgroundColor: colors.primary[100],
    borderRadius: 20,
    padding: 12,
    gap: 5,
  },
  free: { backgroundColor: colors.brand.premiumMuted },
  switch: { flexDirection: 'row', backgroundColor: colors.brand.surfaceMuted, borderRadius: 24 },
  choice: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 24,
  },
  active: { backgroundColor: colors.brand.secondary },
  result: { borderRadius: 20, overflow: 'hidden', backgroundColor: colors.brand.surface },
  map: { height: 88, backgroundColor: colors.primary[100], alignItems: 'center', justifyContent: 'center' },
  pin: { position: 'absolute' },
  sample: { padding: 12 },
  like: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  tip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.brand.line,
  },
});
