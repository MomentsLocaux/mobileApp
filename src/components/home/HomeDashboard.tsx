import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { colors, spacing, typography } from '@/constants/theme';
import { visibleWidgets, widgetRegistry, type Widget } from '@/utils/home-preferences';
import { WidgetArt } from './WidgetArt';

type Props = { order: Widget[]; slots: Record<Widget, React.ReactNode> };
class WidgetBoundary extends React.Component<{ id: Widget; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <Pressable
        style={styles.retry}
        accessibilityRole="button"
        onPress={() => this.setState({ failed: false })}
      >
        <Text style={styles.label}>{widgetRegistry[this.props.id].name} · Réessayer</Text>
      </Pressable>
    ) : (
      this.props.children
    );
  }
}
export function HomeDashboard({ order, slots }: Props) {
  const { fontScale } = useWindowDimensions();
  const mini = (id: Widget) => widgetRegistry[id].format === 'tile';
  const rows: Widget[][] = [];
  for (const id of visibleWidgets(order, (id) => Boolean(slots[widgetRegistry[id].slot]))) {
    const last = rows[rows.length - 1];
    if (fontScale <= 1.25 && mini(id) && last?.length === 1 && mini(last[0])) last.push(id);
    else rows.push([id]);
  }
  const render = (id: Widget) => (
    <WidgetBoundary key={id} id={id}>
      {slots[widgetRegistry[id].slot]}
    </WidgetBoundary>
  );
  if (!rows.length)
    return (
      <Text style={styles.retry}>
        {order.length
          ? 'Aucun contenu disponible pour le moment.'
          : 'Aucun widget actif. Choisis tes widgets dans Profil → Réglages.'}
      </Text>
    );
  return (
    <>
      {rows.map((row) =>
        mini(row[0]) ? (
          <View key={row.join('-')} style={styles.tiles}>
            {row.map((id) => (
              <View key={id} style={styles.tile}>
                <WidgetArt id={id} />
                {render(id)}
              </View>
            ))}
          </View>
        ) : (
          render(row[0])
        ),
      )}
    </>
  );
}
const styles = StyleSheet.create({
  retry: { padding: spacing.md, backgroundColor: colors.brand.page, color: colors.brand.text },
  label: { ...typography.label, color: colors.brand.text },
  tiles: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.l },
  tile: {
    flex: 1,
    minHeight: 138,
    backgroundColor: colors.brand.surface,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'stretch',
    overflow: 'hidden',
  },
});
