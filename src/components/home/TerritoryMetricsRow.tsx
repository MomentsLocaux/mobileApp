import React from 'react';
import { StyleSheet, View } from 'react-native';
import { HomeMapAction } from './HomeMapAction';
import { spacing } from '@/constants/theme';
import { formatTerritoryCount } from '@/utils/territory-activity';
import type { TerritoryMetric } from '@/services/territory-overview.service';

type Metric = Exclude<TerritoryMetric, 'sinceVisit'>;

type Props = {
  dated?: boolean;
  counts: Record<Metric, number>;
  truncated: Record<Metric, boolean>;
  onPress: (metric: Metric) => void;
};

const ITEMS: { key: Metric; label: string; hint: string }[] = [
  { key: 'today', label: 'Sorties du jour', hint: 'Sorties du jour, événements de la journée' },
  { key: 'free', label: 'Gratuites', hint: 'Sorties du jour indiquées comme gratuites' },
  { key: 'recent', label: 'Nouveautés', hint: 'Événements publiés depuis 24 heures' },
];

export function TerritoryMetricsRow({ dated, counts, truncated, onPress }: Props) {
  return (
    <View style={styles.bar}>
      {ITEMS.filter(item => !dated || item.key !== 'recent').map((item) => {
        const label = formatTerritoryCount(counts[item.key], truncated[item.key]);
        const disabled = counts[item.key] === 0;
        return (
          <HomeMapAction
            key={item.key}
            variant="metric"
            accessibilityLabel={`${item.hint}, ${label}. Voir sur la carte.`}
            label={label}
            detail={item.label}
            disabled={disabled}
            onPress={() => onPress(item.key)}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { marginHorizontal: spacing.l, flexDirection: 'row', gap: spacing.xs },
});
