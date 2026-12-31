import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Images, Info, MessageCircle, Users } from 'lucide-react-native';
import { colors, spacing, typography } from '@/constants/theme';
import { haptics } from '@/utils/haptics';

export type EventAlbumTab = 'info' | 'photos' | 'comments' | 'people';

export type EventAlbumTabCounts = Partial<Record<Exclude<EventAlbumTab, 'info'>, number>>;

const TABS = [
  { value: 'info', label: 'Infos', Icon: Info },
  { value: 'photos', label: 'Photos & souvenirs', Icon: Images },
  { value: 'comments', label: 'Commentaires', Icon: MessageCircle },
  { value: 'people', label: 'Personnes', Icon: Users },
] as const;

type Props = {
  value: EventAlbumTab;
  onChange: (tab: EventAlbumTab) => void;
  counts?: EventAlbumTabCounts;
};

function formatTabCount(count: number): string {
  return count > 99 ? '99+' : String(count);
}

export function EventAlbumTabBar({ value, onChange, counts }: Props) {
  const { width } = useWindowDimensions();
  const compact = width < 375;

  return (
    <View
      style={styles.container}
      accessibilityRole="tablist"
      accessibilityLabel="Sections de l’album"
    >
      {TABS.map(({ value: tab, label, Icon }) => {
        const selected = value === tab;
        const count = tab === 'info' ? undefined : counts?.[tab];
        const accessibilityLabel =
          typeof count === 'number' ? `${label}, ${count}` : label;
        return (
          <Pressable
            key={tab}
            style={[styles.tab, selected && styles.tabSelected]}
            onPress={() => {
              if (selected) return;
              haptics.selection();
              onChange(tab);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={accessibilityLabel}
          >
            <View style={styles.iconRow}>
              <Icon
                size={compact ? 17 : 19}
                color={selected ? colors.brand.secondary : colors.brand.text}
                strokeWidth={selected ? 2.4 : 2}
              />
              {typeof count === 'number' ? (
                <Text
                  style={[
                    styles.count,
                    compact && styles.countCompact,
                    selected && styles.countSelected,
                  ]}
                >
                  {formatTabCount(count)}
                </Text>
              ) : null}
            </View>
            <Text
              style={[
                styles.label,
                compact && styles.labelCompact,
                selected && styles.labelSelected,
              ]}
              numberOfLines={compact && tab === 'photos' ? 2 : 1}
            >
              {compact && tab === 'photos' ? 'Photos' : label}
            </Text>
            {selected ? <View style={styles.indicator} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.brand.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.brand.line,
  },
  tab: {
    flex: 1,
    minWidth: 0,
    minHeight: 58,
    paddingHorizontal: 2,
    paddingTop: 8,
    paddingBottom: 9,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    position: 'relative',
  },
  tabSelected: {
    backgroundColor: 'rgba(124, 181, 24, 0.08)',
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 20,
  },
  count: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  countCompact: {
    fontSize: 11,
    lineHeight: 13,
  },
  countSelected: {
    color: colors.brand.secondary,
  },
  label: {
    ...typography.caption,
    color: colors.brand.text,
    fontWeight: '600',
    textAlign: 'center',
  },
  labelCompact: {
    fontSize: 11,
    lineHeight: 13,
  },
  labelSelected: {
    color: colors.brand.text,
    fontWeight: '800',
  },
  indicator: {
    position: 'absolute',
    bottom: 0,
    left: '18%',
    right: '18%',
    height: 3,
    borderRadius: 3,
    backgroundColor: colors.brand.secondary,
  },
});
