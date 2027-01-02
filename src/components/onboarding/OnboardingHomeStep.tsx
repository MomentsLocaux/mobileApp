import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, Plus, Settings } from 'lucide-react-native';
import { HomePresetPicker } from '@/components/home/HomePresetPicker';
import { WidgetArt } from '@/components/home/WidgetArt';
import { colors, spacing, typography } from '@/constants/theme';
import { haptics } from '@/utils/haptics';
import { allWidgets, presetLayout, presets, widgetRegistry, type HomeLayout } from '@/utils/home-preferences';

export function OnboardingHomeStep({ layout, onChange }: {
  layout: HomeLayout;
  onChange: (layout: HomeLayout) => void;
}) {
  const count = layout.order.length;
  return (
    <View style={styles.content}>
      <Text accessibilityRole="header" style={styles.title}>Ton accueil, à ta façon</Text>
      <Text style={styles.body}>Fais défiler les modèles, puis choisis les widgets à garder.</Text>
      <HomePresetPicker onboarding layout={layout} onChoose={base => {
        haptics.selection();
        onChange(presetLayout(base));
      }} />
      <View style={styles.tip}>
        <Settings size={22} color={colors.brand.text} />
        <Text style={[styles.body, styles.copy]}>
          Sur l’accueil, maintiens un widget pour le déplacer ou le retirer. La roue dentée te permet d’en ajouter à tout moment.
        </Text>
      </View>
      <Text style={styles.label} accessibilityLiveRegion="polite">
        {count} widget{count > 1 ? 's' : ''} sur ton accueil
      </Text>
      {allWidgets.map(id => {
        const widget = widgetRegistry[id];
        const selected = layout.order.includes(id);
        return (
          <Pressable key={id} accessibilityRole="checkbox" accessibilityState={{ checked: selected }} aria-checked={selected}
            accessibilityLabel={widget.name} accessibilityHint={widget.description}
            style={[styles.row, selected && styles.selected]}
            onPress={() => {
              haptics.selection();
              const order = selected ? layout.order.filter(key => key !== id) : [...layout.order, id];
              onChange({ ...layout, order, custom: order.join() !== presets[layout.base].order.join() });
            }}>
            <WidgetArt id={id} mode="preview" />
            <View style={styles.copy}>
              <Text style={styles.label}>{widget.name}</Text>
              <Text style={styles.description}>{widget.description}</Text>
            </View>
            <View style={[styles.toggle, selected && styles.checked]}>
              {selected ? <Check size={16} color={colors.brand.onAccent} /> : <Plus size={16} color={colors.brand.text} />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.sm },
  title: { ...typography.h2, letterSpacing: -1.1, color: colors.brand.text },
  body: { ...typography.bodySmall, lineHeight: 20, color: colors.brand.textSecondary },
  tip: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, marginVertical: 6,
    borderRadius: 18, backgroundColor: colors.brand.surfaceMuted },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 1,
    borderColor: colors.brand.line, padding: 12, backgroundColor: colors.brand.surface },
  selected: { borderColor: colors.brand.secondary },
  copy: { flex: 1, gap: 3 },
  label: { ...typography.label, color: colors.brand.text },
  description: { ...typography.caption, color: colors.brand.textSecondary },
  toggle: { marginLeft: 8, padding: 5, borderRadius: 14, backgroundColor: colors.brand.surfaceMuted },
  checked: { backgroundColor: colors.brand.secondary },
});
