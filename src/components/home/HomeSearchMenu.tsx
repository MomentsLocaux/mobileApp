import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, typography } from '@/constants/theme';
import { MapboxService, type GeocodeResult } from '@/services/mapbox.service';
import { nearestTerritoryRadius, TERRITORY_RADII_KM, type TerritoryPoint } from '@/utils/territory-activity';
import { TerritoryInfoModal } from './TerritoryInfoModal';
import { HomeMapAction } from './HomeMapAction';

type Place = { center: TerritoryPoint | null; label: string; radiusKm: number };
type Props = {
  initial: Place;
  onClose: () => void;
  onSelect: (place: Place) => void;
};

export function HomeSearchMenu({ initial, onClose, onSelect }: Props) {
  const [place, setPlace] = useState(initial);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<GeocodeResult[]>([]);
  const [message, setMessage] = useState('');
  const [radiusKm, setRadius] = useState(nearestTerritoryRadius(initial.radiusKm));
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const results = await MapboxService.search(term, { types: 'place,locality' });
        if (active) {
          setMatches(results);
          setMessage(results.length ? '' : 'Aucune commune trouvée.');
        }
      } catch {
        if (active) setMessage('Recherche indisponible. Réessaie dans un instant.');
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <TerritoryInfoModal visible title="Mon territoire" onClose={onClose}>
      <Text style={styles.label}>{place.center ? place.label : 'Choisis une commune'}</Text>
      <TextInput
        style={styles.field}
        accessibilityLabel="Rechercher une commune"
        placeholder="Rechercher une commune"
        value={query}
        onChangeText={(value) => {
          setQuery(value);
          setMatches([]);
          setMessage(value.trim().length >= 2 ? 'Recherche…' : '');
        }}
      />
      {message ? <Text style={styles.text}>{message}</Text> : null}
      {matches.map((result) => (
        <Pressable
          key={result.latitude + ',' + result.longitude}
          accessibilityRole="button"
          style={styles.row}
          onPress={() => {
            setPlace({
              ...initial,
              center: { latitude: result.latitude, longitude: result.longitude },
              label: result.city || result.label,
            });
            setMatches([]);
            setQuery('');
            setMessage('');
          }}
        >
          <Text style={styles.text}>{result.label}</Text>
        </Pressable>
      ))}
      <View style={styles.radii}>
        {TERRITORY_RADII_KM.map((r) => (
          <Pressable
            key={r}
            accessibilityRole="button"
            accessibilityState={{ selected: r === radiusKm }}
            style={[styles.radius, r === radiusKm && styles.active]}
            onPress={() => setRadius(r)}
          >
            <Text style={styles.label}>{r} km</Text>
          </Pressable>
        ))}
      </View>
      <HomeMapAction
        variant="wide"
        label="Enregistrer"
        accessibilityLabel="Enregistrer mon territoire"
        disabled={!place.center || !!query.trim()}
        onPress={() => onSelect({ ...place, radiusKm })}
      />
    </TerritoryInfoModal>
  );
}

const styles = StyleSheet.create({
  text: { ...typography.body, color: colors.brand.text },
  label: { ...typography.body, fontWeight: '700', color: colors.brand.text },
  field: {
    ...typography.body,
    color: colors.brand.text,
    borderWidth: 1,
    borderColor: colors.primary[200],
    borderRadius: 16,
    padding: 12,
    minHeight: 46,
  },
  row: { minHeight: 44, justifyContent: 'center' },
  radii: { flexDirection: 'row', gap: 4 },
  radius: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  active: { backgroundColor: colors.primary[100] },
});
