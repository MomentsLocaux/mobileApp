import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { BookOpen, Search } from 'lucide-react-native';
import { colors, typography } from '@/constants/theme';
import { MapboxService, type GeocodeResult } from '@/services/mapbox.service';
import { nearestTerritoryRadius, TERRITORY_RADII_KM, type Notebook, type TerritoryPoint } from '@/utils/territory-activity';
import { toLocalDateKey } from '@/utils/agenda';
import { searchDateHorizonEnd } from '@/utils/search-date-horizon';
import { TerritoryInfoModal } from './TerritoryInfoModal';
import { SearchBar } from '@/components/search/SearchBar';
import { HomeMapAction } from './HomeMapAction';

type Props = {
  initial: Omit<Notebook, 'center'> & { center: TerritoryPoint | null };
  onClose: () => void;
  search: boolean;
  hasLocation: boolean;
  onSearch: () => void;
  onApply: () => void;
  onSelect: (book: Notebook) => void;
};

export function HomeSearchMenu({ initial, onClose, onSearch, onSelect, search, hasLocation, onApply }: Props) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const horizonEnd = new Date(searchDateHorizonEnd(today) + 'T12:00:00');
  const [editing, setEditing] = useState(false);
  const [place, setPlace] = useState(initial);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<GeocodeResult[]>([]);
  const [message, setMessage] = useState('');
  const [radiusKm, setRadius] = useState(nearestTerritoryRadius(initial.radiusKm));
  const [date, setDate] = useState(() => new Date(initial.day + 'T12:00:00'));
  const [picking, setPicking] = useState(false);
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
    return () => { active = false; clearTimeout(timer); };
  }, [query]);

  const dateLabel = date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <TerritoryInfoModal visible fullScreen={search} title={editing ? 'Le carnet d’un lieu' : 'Que veux-tu découvrir ?'} onClose={onClose}>
      {search ? (
        <SearchBar standalone hasLocation={hasLocation} surface="map" onApply={onApply}
          onExpandedChange={expanded => { if (!expanded) onClose(); }} />
      ) : !editing ? <>
        <HomeMapAction variant="wide" icon={Search} label="Rechercher des événements"
          detail="Voir les résultats sur la carte" accessibilityLabel="Rechercher des événements" onPress={onSearch} />
        <HomeMapAction variant="wide" icon={BookOpen} label="Voir le carnet d’un lieu"
          detail="Explorer l’accueil pour une ville et une date" accessibilityLabel="Voir le carnet d’un lieu" onPress={() => setEditing(true)} />
      </> : <>
        <Text style={styles.label}>{place.center ? place.label : 'Choisis une commune'}</Text>
        <TextInput style={styles.field} accessibilityLabel="Rechercher une commune" placeholder="Rechercher une commune"
          value={query} onChangeText={value => {
            setQuery(value);
            setMatches([]);
            setMessage(value.trim().length >= 2 ? 'Recherche…' : '');
          }} />
        {message ? <Text style={styles.text}>{message}</Text> : null}
        {matches.map(result => (
          <Pressable key={result.latitude + ',' + result.longitude} accessibilityRole="button" style={styles.row} onPress={() => {
            setPlace({ ...initial, center: { latitude: result.latitude, longitude: result.longitude }, label: result.city || result.label });
            setMatches([]);
            setQuery('');
            setMessage('');
          }}><Text style={styles.text}>{result.label}</Text></Pressable>
        ))}
        <View style={styles.radii}>
          {TERRITORY_RADII_KM.map(r => (
            <Pressable key={r} accessibilityRole="button" accessibilityState={{ selected: r === radiusKm }}
              style={[styles.radius, r === radiusKm && styles.active]} onPress={() => setRadius(r)}>
              <Text style={styles.label}>{r} km</Text>
            </Pressable>
          ))}
        </View>
        {Platform.OS !== 'ios' && <Pressable style={styles.field} accessibilityRole="button" onPress={() => setPicking(true)}>
          <Text style={styles.label}>{dateLabel}</Text>
        </Pressable>}
        {(Platform.OS === 'ios' || picking) && <DateTimePicker value={date} minimumDate={today} maximumDate={horizonEnd}
          mode="date" locale="fr-FR" display={Platform.OS === 'ios' ? 'compact' : 'default'}
          onChange={(_, selected) => { setPicking(false); if (selected) setDate(selected); }} />}
        <Text style={styles.text}>Pour une date à venir, tu verras les sorties programmées et l’indice d’activité prévu.</Text>
        <HomeMapAction variant="wide" icon={BookOpen} label="Afficher le carnet" accessibilityLabel="Afficher le carnet"
          disabled={!place.center || !!query.trim() || date < today || date > horizonEnd} onPress={() => {
            if (place.center) onSelect({ center: place.center, label: place.label, day: toLocalDateKey(date), radiusKm });
          }} />
      </>}
    </TerritoryInfoModal>
  );
}

const styles = StyleSheet.create({
  text: { ...typography.body, color: colors.brand.text },
  label: { ...typography.body, fontWeight: '700', color: colors.brand.text },
  field: { ...typography.body, color: colors.brand.text, borderWidth: 1, borderColor: colors.primary[200], borderRadius: 16, padding: 12, minHeight: 46 },
  row: { minHeight: 44, justifyContent: 'center' },
  radii: { flexDirection: 'row', gap: 4 },
  radius: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  active: { backgroundColor: colors.primary[100] },
});
