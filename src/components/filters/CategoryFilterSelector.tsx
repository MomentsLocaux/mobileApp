import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getCategoryColor } from '@/constants/categories';
import { Check } from 'lucide-react-native';
import { CategoryGlyph } from './CategoryGlyph';
import { colors, typography } from '@/constants/theme';

type Props = {
  categories: { id: string; slug: string; label: string }[];
  values: string[];
  onChange: (values: string[]) => void;
  testID?: string;
};

/** One category presentation for search and map refinement. */
export function CategoryFilterSelector({ categories, values, onChange, testID }: Props) {
  const allSelected = categories.length > 0 && categories.every(cat => values.includes(cat.id));
  if (!categories.length) return null;
  return <View style={styles.section} testID={testID}>
    <View style={styles.header}>
      <Text style={styles.title}>Catégories</Text>
      <TouchableOpacity accessibilityRole="button" style={styles.all} onPress={() => onChange(allSelected ? [] : categories.map(cat => cat.id))}>
        <Text style={styles.allText}>{allSelected ? 'Tout désélectionner' : 'Tout sélectionner'}</Text>
      </TouchableOpacity>
    </View>
    <View style={styles.rows}>
      {categories.map(cat => {
        const active = values.includes(cat.id);
        const accent = getCategoryColor(cat.id);
        return <TouchableOpacity key={cat.id} testID={testID ? `${testID}-${cat.id}` : undefined}
          accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={cat.label}
          onPress={() => onChange(active ? values.filter(id => id !== cat.id) : [...values, cat.id])}
          activeOpacity={0.75}
          style={[styles.row, active && styles.selected]}>
          <View style={[styles.tile, { backgroundColor: `${accent}1C` }]}>
            <CategoryGlyph slug={cat.slug} accent={accent} />
          </View>
          <Text style={[styles.label, active && styles.activeLabel]}>{cat.label}</Text>
          <View style={[styles.check, active && styles.checked]}>
            {active && <Check size={16} color={colors.brand.page} strokeWidth={2.8} />}
          </View>
        </TouchableOpacity>;
      })}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
  title: { ...typography.body, fontWeight: '700', color: colors.brand.text },
  all: { maxWidth: '100%', minHeight: 44, justifyContent: 'center' },
  allText: { ...typography.bodySmall, color: colors.brand.text, textDecorationLine: 'underline' },
  rows: { gap: 8 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62,
    paddingLeft: 9, paddingRight: 15, paddingVertical: 8, borderRadius: 18,
    backgroundColor: colors.brand.surface, borderWidth: 1, borderColor: colors.brand.line,
  },
  selected: { backgroundColor: colors.brand.surfaceMuted, borderColor: colors.primary[700] },
  tile: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  label: { ...typography.subtitle, flex: 1, minWidth: 0, color: colors.brand.ink },
  activeLabel: { fontWeight: '700' },
  check: {
    width: 22, height: 22, borderRadius: 8, borderWidth: 1.5, borderColor: colors.brand.textSecondary,
    alignItems: 'center', justifyContent: 'center',
  },
  checked: { backgroundColor: colors.brand.ink, borderColor: colors.brand.ink },
});
