import DateTimePicker from '@react-native-community/datetimepicker';
import { BookOpen, Check, Search } from 'lucide-react-native';
import { toLocalDateKey } from '@/utils/agenda';
import { searchDateHorizonEnd } from '@/utils/search-date-horizon';
import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CloseIcon, LocationIcon } from '@/components/ui/ActionIcons';
import { colors, spacing, typography } from '@/constants/theme';
import { MapboxService, type GeocodeResult } from '@/services/mapbox.service';
import {
  nearestTerritoryRadius,
  TERRITORY_RADII_KM,
  type TerritoryPoint,
  type Notebook,
} from '@/utils/territory-activity';
import { TerritoryInfoModal } from './TerritoryInfoModal';
import { HomeMapAction } from './HomeMapAction';

type Place = { center: TerritoryPoint | null; label: string; radiusKm: number };
type Props = {
  mode: 'place' | 'discover' | 'explore';
  onExplore: (book: Notebook) => void;
  initialDay?: string;
  onSearch: () => void;
  initial: Place;
  onClose: () => void;
  onSelect: (place: Place) => void;
};

export function HomeSearchMenu({ initial, onClose, onSelect, mode, onSearch, onExplore, initialDay }: Props) {
  const [step, setStep] = useState<'place' | 'discover' | 'explore'>(mode);
  const exploring = step === 'explore';
  const [date, setDate] = useState(() => (initialDay ? new Date(initialDay + 'T12:00:00') : new Date()));
  const [picking, setPicking] = useState(false);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lastDay = searchDateHorizonEnd(today);
  const day = toLocalDateKey(date);
  const fieldLabel = exploring ? 'Rechercher une ville ou un quartier' : 'Rechercher une commune';
  const input = useRef<TextInput>(null);
  const [place, setPlace] = useState(initial);
  const [hasChosen, setHasChosen] = useState(false);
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
          label="Explorer une ville ou un quartier"
          detail="Capte l’ambiance locale et repère les sorties du moment."
          accessibilityLabel="Explorer une ville ou un quartier"
          onPress={() => setStep('explore')}
        />
      </TerritoryInfoModal>
    );
  return (
    <TerritoryInfoModal
      visible
      title={exploring ? 'Envie d’ailleurs ?' : 'Mon territoire'}
      onClose={onClose}
    >
      {exploring && (
        <Text style={styles.text}>
          {day === toLocalDateKey(today)
            ? 'Téléporte-toi dans une ville ou un quartier pour en capter l’ambiance du moment.'
            : 'Téléporte-toi dans une ville ou un quartier pour découvrir les sorties prévues ce jour-là.'}
        </Text>
      )}
      {!exploring && <Text style={styles.label}>{place.center ? place.label : 'Choisis une commune'}</Text>}
      <TextInput
        ref={input}
        autoCorrect={exploring ? false : undefined}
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
      {exploring && place.center && !query.trim() && (
        <View style={styles.destination}>
          <Text style={styles.caption}>{hasChosen ? 'Destination choisie' : 'Zone actuelle'}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: true }}
            accessibilityLabel={`${place.label}, retirer la destination`}
            accessibilityLiveRegion="polite"
            style={styles.selectedPlace}
            onPress={() => {
              setPlace({ ...place, center: null, label: '' });
              setHasChosen(false);
              input.current?.focus();
            }}
          >
            {hasChosen
              ? <Check size={18} color={colors.brand.onAccent} />
              : <LocationIcon size={18} color={colors.brand.onAccent} />}
            <Text style={styles.placeName}>{place.label}</Text>
            <CloseIcon size={18} color={colors.brand.onAccent} />
          </Pressable>
        </View>
      )}
      {message ? <Text style={styles.text}>{message}</Text> : null}
      {matches.map((result) => (
        <Pressable
          key={result.latitude + ',' + result.longitude + ',' + result.label}
          accessibilityRole="button"
          style={styles.row}
          onPress={() => {
            if (exploring) {
              Keyboard.dismiss();
              setHasChosen(true);
            }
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
      {exploring && <Text style={styles.label}>Rayon autour du lieu</Text>}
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
          <Text style={styles.caption}>Tes widgets s’adaptent à ce lieu sans modifier ta zone habituelle.</Text>
          <HomeMapAction
            variant="wide"
            icon={BookOpen}
            label="Me téléporter"
            accessibilityLabel={place.center ? `Me téléporter à ${place.label}` : 'Me téléporter'}
            disabled={!place.center || !!query.trim() || day < toLocalDateKey(today) || day > lastDay}
            onPress={() => {
              if (place.center) onExplore({ center: place.center, label: place.label, day, radiusKm });
            }}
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
  caption: { ...typography.caption, color: colors.brand.textSecondary },
  destination: { gap: spacing.xs },
  selectedPlace: {
    alignSelf: 'flex-start', maxWidth: '100%', minHeight: 44,
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    borderRadius: 22, backgroundColor: colors.brand.secondary,
  },
  placeName: { ...typography.label, fontWeight: '700', flexShrink: 1, color: colors.brand.onAccent },
  field: {
    // Let iOS size the line so single-line inputs keep the descenders.
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    color: colors.brand.text,
    borderWidth: 1,
    borderColor: colors.primary[200],
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    textAlignVertical: 'center',
    minHeight: 48,
  },
  row: { minHeight: 44, justifyContent: 'center' },
  radii: { flexDirection: 'row', gap: 4 },
  radius: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  active: { backgroundColor: colors.primary[100] },
});
