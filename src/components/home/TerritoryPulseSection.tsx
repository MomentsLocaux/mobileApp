// Conservé pour référence. Le fil « La vie d'ici » compose ces signaux dans TerritoryLifeSection.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Activity, CalendarPlus, ChevronRight, Clock, Heart, Image as ImageIcon } from 'lucide-react-native';
import { colors, shadows, spacing, typography } from '@/constants/theme';
import type { TerritoryPulseItem } from '@/services/territory-signals.service';
import { formatTerritoryPulse } from '@/utils/territory-pulse';
import { TerritorySectionHeader } from './TerritorySectionHeader';

type Props = {
  items: TerritoryPulseItem[];
  now: Date;
  onOpen: (item: TerritoryPulseItem) => void;
  onSeeMore: () => void;
};

const icons = {
  starting_soon: { Icon: Clock, color: '#086CA6', backgroundColor: '#E5F4FF' },
  new_event: { Icon: CalendarPlus, color: '#40780B', backgroundColor: '#EFF7E2' },
  memory: { Icon: ImageIcon, color: '#7B38BD', backgroundColor: '#F3EBFF' },
  interest: { Icon: Heart, color: colors.brand.error, backgroundColor: '#FFECEF' },
};

export function TerritoryPulseSection({ items, now, onOpen, onSeeMore }: Props) {
  const lines = items.flatMap(item => {
    const line = formatTerritoryPulse(item, now);
    return line ? [{ item, line }] : [];
  });
  if (!lines.length) return null;

  return (
    <View style={styles.section}>
      <TerritorySectionHeader
        icon={Activity}
        title="Le pouls local"
        subtitle="L’actualité qui fait vivre ton territoire."
        action="Voir tout"
        onSeeMore={onSeeMore}
      />
      <View style={styles.list}>
        {lines.map(({ item, line }) => {
          const { Icon, color, backgroundColor } = icons[item.kind];
          const meta = line.meta.startsWith('il y a ') ? line.meta.replaceAll(' ', '\u00a0') : line.meta;
          return (
            <Pressable
              key={`${item.kind}:${item.eventId}`}
              accessibilityRole="button"
              accessibilityLabel={[line.headline, line.detail, line.meta].filter(Boolean).join('. ')}
              onPress={() => onOpen(item)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={[styles.icon, { backgroundColor }]}><Icon size={23} color={color} /></View>
              <View style={styles.copy}>
                <Text style={styles.headline} numberOfLines={2}>{line.headline}</Text>
                <Text style={styles.detail} numberOfLines={2}>
                  {line.detail}{meta ? <Text style={styles.meta}>{` ·\u00a0${meta}`}</Text> : null}
                </Text>
              </View>
              <ChevronRight size={19} color={colors.brand.textSecondary} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginHorizontal: spacing.sm, paddingVertical: spacing.md, borderRadius: 26,
    backgroundColor: colors.brand.surface, ...shadows.sm,
  },
  list: { marginHorizontal: 12, marginTop: 12, gap: 9 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 9, padding: 8, borderRadius: 18,
    backgroundColor: colors.brand.surface, ...shadows.md,
  },
  pressed: { backgroundColor: colors.brand.page },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, gap: 2 },
  headline: { ...typography.label, color: colors.brand.text },
  detail: { ...typography.bodySmall, flexShrink: 1, color: colors.brand.text },
  meta: { ...typography.bodySmall, color: colors.brand.textSecondary },
});
