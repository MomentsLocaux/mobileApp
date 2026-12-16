import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '@/constants/theme';
import { TerritoryInfoModal } from './TerritoryInfoModal';
import type { TerritoryOverview } from '@/services/territory-overview.service';

type Props = {
  dated?: boolean;
  visible: boolean;
  overview: TerritoryOverview | null;
  onClose: () => void;
};

export function LocalActivityInfoSheet({ dated, visible, overview, onClose }: Props) {
  if (!overview) return null;
  const { index, legend, counts, radiusKm, scheduleUncertain } = overview;
  const outings = counts.window === 1 ? '1 sortie recensée' : `${counts.window} sorties recensées`;

  return (
    <TerritoryInfoModal title={dated ? 'Indice d’activité prévu' : 'L’indice du territoire'} visible={visible} onClose={onClose}>
      {index == null ? (
        <Text style={styles.body}>
          On connaît encore trop peu de sorties dans ce rayon pour afficher un score fiable. Tu peux quand même consulter les sorties disponibles ou élargir ta recherche.
        </Text>
      ) : (
        <View style={styles.summary}>
          <Text style={styles.heading}>{index}/100 · {legend}</Text>
          <Text style={styles.body}>{outings} dans un rayon de {radiusKm} km pour {dated ? 'la date choisie et le lendemain' : 'aujourd’hui et demain'}.</Text>
        </View>
      )}
      <Text style={styles.body}>
        Plus le score est élevé, plus tu as de choix pour sortir. Il tient aussi compte de la variété, des horaires et des distances. Il ne prédit pas la fréquentation.
      </Text>
      <Text style={styles.heading}>Trois exemples dans un rayon de 20 km</Text>
      <Text style={styles.body}>
        <Text style={styles.heading}>27/100</Text> · Deux sorties demain, toutes les deux à plus de 5 km, par exemple un marché et une exposition.
      </Text>
      <Text style={styles.body}>
        <Text style={styles.heading}>66/100</Text> · Huit sorties dans cinq catégories, dont quatre à 5 km ou moins.
      </Text>
      <Text style={styles.body}>
        <Text style={styles.heading}>92/100</Text> · Quarante sorties très variées, dont 28 à 5 km ou moins. Beaucoup sont déjà en cours ou commencent bientôt.
      </Text>
      <Text style={styles.note}>
        Le décor suit la lumière et la météo du territoire. La météo ne change pas le score. Données météo fournies par Open-Meteo.
      </Text>
      {scheduleUncertain > 0 ? (
        <Text style={styles.note}>
          Quand l’heure de fin manque, la sortie compte uniquement le jour où elle commence.
        </Text>
      ) : null}
    </TerritoryInfoModal>
  );
}

const styles = StyleSheet.create({
  summary: {
    backgroundColor: colors.brand.surfaceMuted,
    borderRadius: 16,
    padding: 12,
    gap: spacing.xs,
  },
  heading: {
    ...typography.h6,
    color: colors.brand.text,
    flexShrink: 1,
  },
  body: {
    ...typography.bodySmall,
    color: colors.brand.text,
  },
  note: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
});
