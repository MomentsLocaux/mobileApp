import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { colors, spacing, typography } from '@/constants/theme';
import { presets, type HomeLayout, type Preset, type Widget } from '@/utils/home-preferences';
import { WidgetArt } from './WidgetArt';

const cards: Record<Preset, { art: Widget; detail: string }> = {
  territory: { art: 'activity', detail: 'Nouveautés et vie locale' },
  explorer: { art: 'gem', detail: 'Pépites et idées de Lumia' },
  spontaneous: { art: 'tonight', detail: 'Maintenant et ce soir' },
  planner: { art: 'next', detail: 'Agenda et jours à venir' },
  family: { art: 'weekend', detail: 'Week-end, météo et gratuité' },
  daily: { art: 'today', detail: 'Les idées du jour' },
};

export function HomePresetPicker({ layout, onChoose, onboarding = false }: {
  layout: HomeLayout;
  onChoose: (id: Preset) => void;
  onboarding?: boolean;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards}>
      {(Object.keys(cards) as Preset[]).map(id => {
        if (onboarding && id === 'daily' && layout.base !== id) return null;
        const active = !layout.custom && layout.base === id;
        const { art, detail } = cards[id];
        return (
          <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: active }} aria-checked={active}
            accessibilityLabel={presets[id].name + '. ' + detail}
            onPress={() => onChoose(id)} style={[styles.card, active && styles.active]}>
            <WidgetArt id={art} />
            <View style={styles.top}>
              <Text style={styles.count}>{presets[id].order.length} widgets</Text>
              {active && <View style={styles.tick}><Check size={16} color={colors.brand.onAccent} /></View>}
            </View>
            <Text style={styles.name}>{presets[id].name}</Text>
            <Text style={styles.detail}>{detail}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cards: { gap: spacing.sm },
  card: { width: 164, borderRadius: 19, borderWidth: 3, borderColor: colors.brand.line,
    backgroundColor: colors.brand.text, padding: 10, gap: 4 },
  active: { borderColor: colors.brand.secondary },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, minHeight: 24 },
  count: { ...typography.caption, color: colors.brand.page, backgroundColor: colors.brand.text,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  tick: { padding: 4, backgroundColor: colors.brand.secondary, borderRadius: 14 },
  name: { ...typography.label, color: colors.brand.page },
  detail: { ...typography.caption, color: colors.brand.page },
});
