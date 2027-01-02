import { WidgetArt } from './WidgetArt';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, ChevronUp, LocateFixed, Search, Settings } from 'lucide-react-native';
import { LocationIcon } from '@/components/ui/ActionIcons';
import { colors, spacing, typography } from '@/constants/theme';
import { TERRITORY_RADII_KM, type TerritoryRadiusKm } from '@/utils/territory-activity';

type Props = {
  context?: string;
  label: string | null;
  radiusKm: number;
  onRadius: (radius: TerritoryRadiusKm) => void;
  onChoosePlace: () => void;
  onSearch: () => void;
  onSettings: () => void;
  onUseMyPosition?: () => void;
};

export function HomeShortcuts({ onSearch, onSettings }: Pick<Props, 'onSearch' | 'onSettings'>) {
  return (
    <>
      <Pressable
        style={styles.icon}
        accessibilityRole="button"
        onPress={onSearch}
        accessibilityLabel="Rechercher une sortie ou explorer une ville ou un quartier"
      >
        <Search size={20} color={colors.brand.text} />
      </Pressable>
      <Pressable
        style={styles.icon}
        accessibilityRole="button"
        collapsable={false}
        onPress={onSettings}
        accessibilityLabel="Réglages de l’accueil"
      >
        <Settings size={19} color={colors.brand.text} />
      </Pressable>
    </>
  );
}

export function TerritoryIntro({
  label,
  context,
  radiusKm,
  onRadius,
  onChoosePlace,
  onSearch,
  onSettings,
  onUseMyPosition,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const Chevron = expanded ? ChevronUp : ChevronDown;
  return (
    <View style={styles.intro}>
      <WidgetArt id="intro" mode="header" />
      <View style={styles.row}>
        <Pressable
          style={styles.place}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={
            label ? `${context || "Lieu"}, ${label}, ${radiusKm} kilomètres. Modifier le territoire.` : 'Choisir un lieu'
          }
          onPress={() => (label ? setExpanded(!expanded) : onChoosePlace())}
        >
          <LocationIcon color={colors.brand.secondary} size={18} />
          <View style={{ flexShrink: 1 }}>
            {!!context && label && <Text style={{ ...typography.caption, color: colors.brand.forest }}>{context}</Text>}
          <Text numberOfLines={1} style={styles.placeLabel}>
            {label ? `${label} · ${radiusKm} km` : 'Choisir un lieu'}
          </Text>
          </View>
          {label ? <Chevron size={18} color={colors.brand.textSecondary} /> : null}
        </Pressable>
        <View style={styles.space} />
        {onUseMyPosition ? (
          <Pressable
            style={styles.icon}
            onPress={onUseMyPosition}
            accessibilityRole="button"
            accessibilityLabel="Utiliser ma position"
          >
            <LocateFixed size={20} color={colors.brand.text} />
          </Pressable>
        ) : null}
        <HomeShortcuts onSearch={onSearch} onSettings={onSettings} />
      </View>
      {expanded && label ? (
        <>
          <View style={styles.row}>
            {TERRITORY_RADII_KM.map((radius) => (
              <Pressable
                key={radius}
                accessibilityRole="button"
                accessibilityState={{ selected: radius === radiusKm }}
                style={[styles.option, radius === radiusKm && styles.selected]}
                onPress={() => {
                  onRadius(radius);
                  setExpanded(false);
                }}
              >
                <Text style={[styles.optionLabel, radius === radiusKm && styles.optionSelected]}>
                  {radius} km
                </Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            style={styles.option}
            onPress={() => {
              setExpanded(false);
              onChoosePlace();
            }}
          >
            <Text style={styles.optionLabel}>Changer de commune</Text>
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { paddingHorizontal: spacing.l, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  place: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 6, flexShrink: 1 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  placeLabel: { ...typography.subtitle, color: colors.brand.text, flexShrink: 1 },
  optionLabel: { ...typography.label, color: colors.brand.text },
  optionSelected: { color: colors.brand.onAccent },
  space: { flex: 1 },
  option: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: colors.brand.surfaceMuted,
  },
  selected: { backgroundColor: colors.brand.secondary },
});
