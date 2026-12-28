import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { TerritoryWeather } from '@/hooks/useTerritoryWeather';
import { TerritoryLandscape } from './TerritoryLandscape';
import { colors, spacing, typography } from '@/constants/theme';
import type { TerritoryMetric, TerritoryOverview } from '@/services/territory-overview.service';
import {
  nextTerritoryRadius,
  type TerritoryRadiusKm,
} from '@/utils/territory-activity';
import { LocalActivityGauge } from './LocalActivityGauge';
import { LocalActivityInfoSheet } from './LocalActivityInfoSheet';
import { TerritoryMetricsRow } from './TerritoryMetricsRow';

type Metric = Exclude<TerritoryMetric, 'sinceVisit'>;

type Props = {
  dated?: boolean;
  conditions: TerritoryWeather;
  visible: boolean;
  onBounds: (y: number, height: number) => void;
  overview: TerritoryOverview | null;
  loading: boolean;
  error: string | null;
  radiusKm: number;
  onWiden: (radiusKm: TerritoryRadiusKm) => void;
  onMetric?: (metric: Metric) => void;
  onRetry: () => void;
  onOpenInfo?: () => void;
};

export function TerritoryActivitySection({
  dated, conditions, visible, onBounds,
  overview,
  loading,
  error,
  radiusKm,
  onWiden,
  onMetric,
  onRetry,
  onOpenInfo,
}: Props) {
  const [infoOpen, setInfoOpen] = useState(false);
  const nextRadius = nextTerritoryRadius(radiusKm);
  const insufficient = overview?.reliability === 'insufficient';

  return (
    <View onLayout={({ nativeEvent: { layout } }) => onBounds(layout.y, layout.height)}>
      {loading && !overview ? (
        <View style={styles.skeleton} accessibilityRole="progressbar" accessibilityLabel="Calcul du territoire" />
      ) : null}
      {error && !overview ? (
        <View style={styles.message}>
          <Text style={styles.messageTitle}>Calcul indisponible</Text>
          <Text style={styles.messageBody}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={onRetry} style={styles.action}>
            <Text style={styles.actionLabel}>Réessayer</Text>
          </Pressable>
        </View>
      ) : null}
      {overview ? (
        <View style={styles.landscape}>
          <TerritoryLandscape conditions={conditions} visible={visible && !infoOpen} index={overview.index} />
          <LocalActivityGauge
            dated={dated}
            index={overview.index}
            legend={
              insufficient
                ? 'Le catalogue de ce territoire est encore léger'
                : overview.legend || 'Une journée tranquille'
            }
            onInfo={() => {
              onOpenInfo?.();
              setInfoOpen(true);
            }}
          />
          {insufficient && nextRadius ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Élargir le rayon à ${nextRadius} kilomètres`}
              onPress={() => onWiden(nextRadius)}
              style={styles.action}
            >
              <Text style={styles.actionLabel}>Élargir à {nextRadius} km</Text>
            </Pressable>
          ) : null}
          {onMetric && <TerritoryMetricsRow dated={dated}
            counts={overview.counts}
            truncated={overview.truncated}
            onPress={onMetric}
          />}
        </View>
      ) : null}
      <LocalActivityInfoSheet dated={dated}
        visible={infoOpen}
        overview={overview}
        onClose={() => setInfoOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  landscape: {
    overflow: 'hidden',
    paddingBottom: spacing.xs,
    gap: spacing.xs,
  },
  skeleton: {
    height: 148,
    marginHorizontal: spacing.l,
    borderRadius: 16,
    backgroundColor: colors.brand.surfaceMuted,
  },
  message: {
    marginHorizontal: spacing.l,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  messageTitle: {
    ...typography.h5,
    color: colors.brand.text,
  },
  messageBody: {
    ...typography.body,
    color: colors.brand.textSecondary,
  },
  action: {
    alignSelf: 'center',
    backgroundColor: colors.brand.secondary,
    borderRadius: 16,
    paddingHorizontal: spacing.md,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    ...typography.body,
    color: colors.brand.onAccent,
    fontWeight: '700',
  },
});
