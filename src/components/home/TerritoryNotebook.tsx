import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight } from 'lucide-react-native';
import { colors, spacing, typography } from '@/constants/theme';
import { useNotebookEvents } from '@/hooks/useNotebookEvents';
import { useTerritoryOverview } from '@/hooks/useTerritoryOverview';
import { useTerritoryWeather } from '@/hooks/useTerritoryWeather';
import type { EventWithCreator } from '@/types/database';
import { getEventLocationLabel } from '@/utils/event-card-display';
import {
  snapTerritoryCenter,
  territoryCellKey,
  type Notebook,
  type TerritoryRadiusKm,
} from '@/utils/territory-activity';
import { TerritoryActivitySection } from './TerritoryActivitySection';
import { HomeMapAction } from './HomeMapAction';

export type NotebookActions = {
  userKey: string;
  onEvent: (event: EventWithCreator) => void;
  onResults: (ids: string[], book: Notebook) => void;
};
type Props = NotebookActions & {
  book: Notebook;
  onRadius: (radius: TerritoryRadiusKm) => void;
  onEdit: () => void;
  onClose: () => void;
};
export function TerritoryNotebook({ book, userKey, onRadius, onEdit, onClose, onEvent, onResults }: Props) {
  const { center, day, radiusKm } = book;
  const snapped = useMemo(() => snapTerritoryCenter(center), [center]);
  const territory = useTerritoryOverview({
    enabled: true,
    snapped,
    cellKey: territoryCellKey(center),
    radiusKm,
    userKey,
    previewDay: day,
  });
  const { overview } = territory;
  const selection = useNotebookEvents(overview?.ids.today);
  // A neutral landscape avoids showing the user's weather for a different place or date.
  const date = useMemo(() => new Date(day + 'T12:00:00'), [day]);
  const conditions = useTerritoryWeather(null, date);
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.toolbar}>
        <Pressable accessibilityRole="button" onPress={onEdit} style={styles.action}>
          <Text style={styles.label}>Modifier</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.action}>
          <Text style={styles.label}>Fermer</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.inset}>
          <Text accessibilityRole="header" style={styles.title}>
            {book.label}
          </Text>
          <Text style={styles.detail}>
            {date.toLocaleDateString('fr-FR', { dateStyle: 'full' })} · {radiusKm} km
          </Text>
        </View>
        <TerritoryActivitySection
          dated
          visible
          conditions={conditions}
          onBounds={() => {}}
          overview={overview}
          loading={territory.loading}
          error={territory.error}
          radiusKm={radiusKm}
          onWiden={onRadius}
          onRetry={territory.refresh}
          onMetric={(metric) => {
            if (overview) onResults(overview.ids[metric], book);
          }}
        />
        {overview && (
          <View style={styles.inset}>
            <Text style={styles.title} accessibilityRole="header">
              Sorties prévues
            </Text>
            {selection.loading && <Text style={styles.detail}>Chargement des sorties…</Text>}
            {selection.error && (
              <Pressable accessibilityRole="button" style={styles.action} onPress={selection.retry}>
                <Text style={styles.label}>{selection.error} Réessayer</Text>
              </Pressable>
            )}
            {!overview.ids.today.length && (
              <Text style={styles.detail}>
                Aucune sortie annoncée pour cette date. Essaie un autre jour ou élargis le rayon.
              </Text>
            )}
            {selection.events.map((event) => (
              <Pressable
                key={event.id}
                style={styles.card}
                accessibilityRole="button"
                onPress={() => onEvent(event)}
              >
                <View style={styles.copy}>
                  <Text style={styles.label}>{event.title}</Text>
                  <Text style={styles.detail}>{getEventLocationLabel(event)}</Text>
                </View>
                <ChevronRight color={colors.brand.text} size={20} />
              </Pressable>
            ))}
            {overview.ids.today.length > 0 && (
              <HomeMapAction
                variant="wide"
                label="Voir toutes les sorties"
                accessibilityLabel="Voir toutes les sorties de cette zone à cette date"
                onPress={() => onResults(overview.ids.today, book)}
              />
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.brand.page },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.l },
  action: { minHeight: 48, justifyContent: 'center' },
  body: { gap: spacing.md, paddingBottom: spacing.l },
  inset: { paddingHorizontal: spacing.l, gap: spacing.sm },
  title: { ...typography.h3, color: colors.brand.text },
  label: { ...typography.subtitle, color: colors.brand.text },
  detail: { ...typography.body, color: colors.brand.textSecondary },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.brand.surface,
    borderRadius: 18,
    padding: spacing.md,
  },
  copy: { flex: 1, gap: spacing.xs },
});
