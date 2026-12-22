import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '@/constants/theme';
import { EventsService } from '@/services/events.service';
import type { EventWithCreator } from '@/types/database';

type Props = { event: EventWithCreator; onOpen: (event: EventWithCreator) => void; onRemove: () => void };

export function CancelledMoment({ event, onOpen, onRemove }: Props) {
  const [results, setResults] = useState<EventWithCreator[]>();
  const [status, setStatus] = useState<'idle' | 'loading' | 'failed'>('idle');
  const start = Date.parse(event.starts_at);
  const canSearch = start > Date.now() && Number.isFinite(event.latitude) && Number.isFinite(event.longitude);

  const search = async () => {
    if (!canSearch || status === 'loading') return;
    setStatus('loading');
    try {
      const windowStart = new Date(Math.max(Date.now(), start - 2 * 3600000)).toISOString();
      const windowEnd = new Date(start + 2 * 3600000).toISOString();
      const candidates = await EventsService.listProposalCandidates({
        latitude: event.latitude!, longitude: event.longitude!, radiusKm: 20,
        windowStart, windowEnd, excludeIds: [event.id], limit: 12,
      });
      const ids = candidates.map(row => row.id).filter(id => id !== event.id);
      const refreshed = await EventsService.getEventsByIds(ids);
      setResults(refreshed.filter(row => row.status === 'published' && row.visibility === 'public' &&
        !row.cancelled_at && Math.abs(Date.parse(row.starts_at) - start) <= 2 * 3600000 &&
        Date.parse(row.starts_at) >= Date.now()).slice(0, 3));
      setStatus('idle');
    } catch { setStatus('failed'); }
  };

  return <View style={styles.box}>
    <Text style={styles.title}>Annulé · {event.title}</Text>
    {canSearch && !results && <Pressable accessibilityRole="button" disabled={status === 'loading'} onPress={search}>
      <Text style={styles.action}>{status === 'loading' ? 'Recherche…' : status === 'failed'
        ? 'Recherche indisponible · Réessayer' : 'Autres sorties à 20 km, à deux heures près'}</Text>
    </Pressable>}
    {results?.length === 0 && <Text style={styles.title}>Aucune autre sortie sur ce créneau.</Text>}
    {results?.map(row => <Pressable key={row.id} accessibilityRole="button" onPress={() => onOpen(row)}>
      <Text style={styles.action}>{row.title} · {row.city} · {new Date(row.starts_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</Text>
    </Pressable>)}
    <Pressable accessibilityRole="button" onPress={onRemove}><Text style={styles.action}>Retirer de mon agenda</Text></Pressable>
  </View>;
}

const styles = StyleSheet.create({
  box: { padding: spacing.md, backgroundColor: colors.brand.surface },
  title: { color: colors.brand.text, fontWeight: '600' },
  action: { color: colors.brand.secondary, paddingVertical: spacing.md, fontWeight: '600' },
});
