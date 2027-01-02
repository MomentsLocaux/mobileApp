import React, { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, Eye, EyeOff } from 'lucide-react-native';
import { DiscoveryEventCard } from '@/components/search/DiscoveryEventCard';
import { BrandLogoSpinner } from '@/components/ui/BrandLogoSpinner';
import { colors, spacing, typography } from '@/constants/theme';
import { EventsService } from '@/services/events.service';
import { useHiddenEvents, changeHiddenEvents } from '@/store/hiddenEventsStore';
import type { EventWithCreator } from '@/types/database';
import { CONTRIBUTION_FAB_STACK_SPACE } from '@/utils/contribution-fab';

export function HiddenMoments({ onOpen }: { onOpen: (event: EventWithCreator) => void }) {
  const { user, ids, error, reload, loaded } = useHiddenEvents();
  const keys = useMemo(() => Array.from(ids), [ids]);
  const [cards, setCards] = useState<Map<string, EventWithCreator>>(new Map());
  const [selection, select] = useState<Set<string> | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [retry, request] = useState(0);
  useEffect(() => {
    let active = true;
    setFailed(false);
    setFetching(keys.length > 0);
    if (!keys.length) {
      setCards(new Map());
      select(null);
      return;
    }
    void EventsService.getEventsByIds(keys)
      .then((events) => {
        if (active) setCards(new Map(events.map((event) => [event.id, event])));
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setFetching(false);
      });
    return () => {
      active = false;
    };
  }, [keys, retry]);
  const chosen = keys.filter((id) => selection?.has(id));
  const toggle = (id: string) =>
    select((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const restore = async (targets: string[]) => {
    if (!user || saving || !targets.length) return;
    setSaving(true);
    try {
      await changeHiddenEvents(user, targets, false);
      select(null);
    } catch {
      Alert.alert('Réaffichage impossible', 'Vérifie ta connexion et réessaie.');
    } finally {
      setSaving(false);
    }
  };
  if (!loaded)
    return (
      <View style={styles.empty}>
        <BrandLogoSpinner size={42} accessibilityLabel="Chargement des moments masqués" />
      </View>
    );
  return (
    <View style={styles.body}>
      {(error || failed) && (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            reload();
            request((n) => n + 1);
          }}
          style={styles.button}
        >
          <Text style={styles.label}>Liste incomplète · Réessayer</Text>
        </Pressable>
      )}
      {!!keys.length && (
        <>
          <View style={styles.bar}>
            <Text style={styles.title}>
              {keys.length} moment{keys.length > 1 ? 's masqués' : ' masqué'}
            </Text>
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => select(selection ? null : new Set())}
              style={styles.button}
            >
              <Text style={styles.label}>{selection ? 'Annuler' : 'Sélectionner'}</Text>
            </Pressable>
          </View>
          {selection && (
            <View style={styles.bar}>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                style={styles.button}
                onPress={() => select(new Set(chosen.length === keys.length ? [] : keys))}
              >
                <Text style={styles.label}>
                  {chosen.length === keys.length ? 'Tout désélectionner' : 'Tout sélectionner'}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={saving || !chosen.length}
                style={[styles.button, chosen.length > 0 && styles.active]}
                onPress={() => void restore(chosen)}
              >
                <Text style={styles.label}>{saving ? 'En cours…' : `Réafficher (${chosen.length})`}</Text>
              </Pressable>
            </View>
          )}
        </>
      )}
      <FlatList
        data={keys}
        keyExtractor={(id) => id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          error ? null : (
            <NoHiddenMoments />
          )
        }
        renderItem={({ item: id }) => {
          const event = cards.get(id);
          const checked = !!selection?.has(id);
          const action = (
            <RestoreAction
              title={event?.title}
              saving={saving}
              checked={checked}
              selection={!!selection}
              onPress={() => (selection ? toggle(id) : void restore([id]))}
            />
          );
          if (!event)
            return (
              <View style={styles.bar}>
                <Text style={styles.caption}>{fetching ? 'Chargement…' : 'Fiche indisponible'}</Text>
                {action}
              </View>
            );
          return (
            <DiscoveryEventCard
              event={event}
              agendaStatus="Masqué"
              action={action}
              onOpen={
                selection
                  ? () => {
                      if (!saving) toggle(id);
                    }
                  : onOpen
              }
            />
          );
        }}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  body: { flex: 1, gap: spacing.sm, paddingTop: spacing.sm },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    flexWrap: 'wrap',
  },
  title: { ...typography.subtitle, color: colors.brand.text, flexShrink: 1 },
  caption: { ...typography.bodySmall, color: colors.brand.textSecondary, textAlign: 'center', flexShrink: 1 },
  button: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 24,
    backgroundColor: colors.brand.surfaceMuted,
  },
  active: { backgroundColor: colors.brand.secondary },
  label: { ...typography.label, color: colors.brand.ink, flexShrink: 1 },
  box: { width: 18, height: 18, borderWidth: 1, borderRadius: 6, borderColor: colors.brand.forest },
  list: { gap: spacing.lg, paddingBottom: CONTRIBUTION_FAB_STACK_SPACE + spacing.xxl },
  empty: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.xl },
});


export function RestoreAction({ title, saving = false, selection = false, checked = false, onPress }: {
  title?: string;
  saving?: boolean;
  selection?: boolean;
  checked?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={selection ? 'checkbox' : 'button'}
      accessibilityState={selection ? { checked, disabled: saving } : { disabled: saving }}
      accessibilityLabel={
        (selection ? 'Sélectionner ' : 'Réafficher ') + (title ?? 'ce moment')
      }
      disabled={saving}
      onPress={onPress}
      style={[styles.button, checked && styles.active]}
    >
      {selection ? (
        checked ? (
          <Check color={colors.brand.ink} size={19} />
        ) : (
          <View style={styles.box} />
        )
      ) : (
        <>
          <Eye size={16} color={colors.brand.ink} />
          <Text style={styles.label}>Réafficher</Text>
        </>
      )}
    </Pressable>
  );
}

export function NoHiddenMoments() {
  return (
    <View style={styles.empty}>
      <EyeOff size={27} color={colors.brand.forest} />
      <Text style={styles.title}>Aucun moment masqué</Text>
      <Text style={styles.caption}>
        Dans Recherche, maintiens le doigt sur une photo ou glisse une fiche vers la gauche pour la
        masquer.
      </Text>
    </View>
  );
}
