import DateTimePicker from '@react-native-community/datetimepicker';
import { BookOpen, Search } from 'lucide-react-native';
import { toLocalDateKey } from '@/utils/agenda';
import { searchDateHorizonEnd } from '@/utils/search-date-horizon';
import { TerritoryNotebook, type NotebookActions } from './TerritoryNotebook';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, typography } from '@/constants/theme';
import { MapboxService, type GeocodeResult } from '@/services/mapbox.service';
import { nearestTerritoryRadius, TERRITORY_RADII_KM, type TerritoryPoint } from '@/utils/territory-activity';
import { TerritoryInfoModal } from './TerritoryInfoModal';
import { HomeMapAction } from './HomeMapAction';

type Place = { center: TerritoryPoint | null; label: string; radiusKm: number };
type Props = NotebookActions & {
  mode: 'place' | 'discover';
  onSearch: () => void;
  initial: Place;
  onClose: () => void;
  onSelect: (place: Place) => void;
};

export function HomeSearchMenu({ initial, onClose, onSelect, mode, onSearch, ...actions }: Props) {
  const [step, setStep] = useState<'place' | 'discover' | 'explore' | 'preview'>(mode);
  const exploring = step === 'explore';
  const [date, setDate] = useState(() => new Date());
  const [picking, setPicking] = useState(false);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lastDay = searchDateHorizonEnd(today);
  const day = toLocalDateKey(date);
  const fieldLabel = exploring ? 'Rechercher une ville ou un quartier' : 'Rechercher une commune';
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
        const results = await MapboxService.search(term, {
          types: exploring ? 'place,locality,neighborhood' : 'place,locality',
        });
        if (active) {
          setMatches(results);
          setMessage(results.length ? '' : 'Aucun lieu trouvé.');
        }
      } catch {
        if (active) setMessage('Recherche indisponible. Réessaie dans un instant.');
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, exploring]);

  if (step === 'discover')
    return (
      <TerritoryInfoModal visible title="Que veux-tu découvrir ?" onClose={onClose}>
        <HomeMapAction
          icon={Search}
          variant="wide"
          label="Rechercher une sortie"
          detail="Lieu, dates, catégories et autres critères"
          accessibilityLabel="Rechercher une sortie par critères"
          onPress={onSearch}
        />
        <HomeMapAction
          icon={BookOpen}
          variant="wide"
          label="Explorer l’ambiance d’un quartier"
          detail="Activité et sorties d’une zone à la date de ton choix"
          accessibilityLabel="Explorer l’ambiance d’un quartier"
          onPress={() => setStep('explore')}
        />
      </TerritoryInfoModal>
    );
  if (step === 'preview' && place.center)
    return (
      <TerritoryInfoModal visible fullScreen title="Ambiance locale" onClose={onClose}>
        <TerritoryNotebook
          {...actions}
          book={{ center: place.center, label: place.label, day, radiusKm }}
          onClose={onClose}
          onEdit={() => setStep('explore')}
          onRadius={setRadius}
        />
      </TerritoryInfoModal>
    );
  return (
    <TerritoryInfoModal
      visible
      title={exploring ? 'L’ambiance d’un lieu' : 'Mon territoire'}
      onClose={onClose}
    >
      {exploring && <Text style={styles.text}>Cet aperçu ne change pas la zone de ton accueil.</Text>}
      <Text style={styles.label}>{place.center ? place.label : 'Choisis une commune'}</Text>
      <TextInput
        style={styles.field}
        accessibilityLabel={fieldLabel}
        placeholder={fieldLabel}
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
              label: exploring ? result.label : result.city || result.label,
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
      {exploring ? (
        <>
          <Text style={styles.label}>Date de la visite</Text>
          {Platform.OS === 'android' && (
            <Pressable style={styles.row} accessibilityRole="button" onPress={() => setPicking(true)}>
              <Text style={styles.text}>
                {date.toLocaleDateString('fr-FR', { dateStyle: 'full' })} · Modifier
              </Text>
            </Pressable>
          )}
          {(Platform.OS === 'ios' || picking) && (
            <DateTimePicker
              value={date}
              minimumDate={today}
              maximumDate={new Date(lastDay + 'T23:59:59')}
              mode="date"
              locale="fr-FR"
              display={Platform.OS === 'ios' ? 'compact' : 'default'}
              onChange={(event, selected) => {
                setPicking(false);
                if (event.type === 'set' && selected) setDate(selected);
              }}
            />
          )}
          <HomeMapAction
            variant="wide"
            icon={BookOpen}
            label="Découvrir l’ambiance"
            accessibilityLabel="Découvrir l’ambiance"
            disabled={!place.center || !!query.trim() || day < toLocalDateKey(today) || day > lastDay}
            onPress={() => setStep('preview')}
          />
        </>
      ) : (
        <HomeMapAction
          variant="wide"
          label="Enregistrer"
          accessibilityLabel="Enregistrer mon territoire"
          disabled={!place.center || !!query.trim()}
          onPress={() => onSelect({ ...place, radiusKm })}
        />
      )}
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
