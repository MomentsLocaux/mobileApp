// Standalone Metro entry for an iOS QA simulator. Never imported by Expo Router.
import React, { useEffect, useState } from 'react';
import { registerRootComponent } from 'expo';
import { SafeAreaView, Text, View } from 'react-native';
import { AgendaMoments } from '../../../src/components/agenda/AgendaMoments';

function Preview() {
  const [session, setSession] = useState();
  const [message, setMessage] = useState('Chargement local…');
  const [lived, setLived] = useState(new Set());
  useEffect(() => {
    fetch('http://127.0.0.1:8789/agenda')
      .then(response => response.json())
      .then(data => {
        if (!data.lot?.startsWith('QA-V1-') || data.events?.length !== 4) throw Error();
        setSession(data);
        setLived(new Set(data.livedIds));
        setMessage('Interactions simulées, aucune synchronisation');
      })
      .catch(() => setMessage('Données locales indisponibles. Vérifier serve-qa.'));
  }, []);
  const action = label => event => setMessage(label + ' · ' + (event?.alias || 'simulation'));
  return <SafeAreaView style={{ flex: 1 }}>
    <View style={{ padding: 10 }}>
      <Text>QA locale · {session?.lot}</Text>
      <Text>{message}</Text>
    </View>
    {session && <AgendaMoments events={session.events} livedIds={lived} now={new Date(session.now)}
      filtered={false} refreshing={false} saving={false}
      onOpen={action('Fiche')} onAlbum={action('Album')} onCalendar={action('Calendrier')}
      onRefresh={action('Actualisation')} onFilters={action('Filtres')} onExplore={action('Explorer')}
      onMark={event => setLived(new Set([...lived, event.id]))}
      onRemove={event => setSession({...session, events:session.events.filter(e => e.id !== event.id)})} />}
  </SafeAreaView>;
}

registerRootComponent(Preview);
