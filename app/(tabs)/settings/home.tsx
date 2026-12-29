import React from 'react';
import { Redirect, useRouter } from 'expo-router';
import { Text } from 'react-native';
import { HomeLayoutEditor } from '@/components/home/HomeLayoutEditor';
import { homeDashboardEnabled } from '@/config/features';
import { useHomeLayout } from '@/store/homeLayoutStore';
import { SettingsLayout } from '@/components/settings/SettingsLayout';

export default function HomeSettings() {
  const router = useRouter();
  const { owner, layout, save } = useHomeLayout(homeDashboardEnabled);
  if (!homeDashboardEnabled) return <Redirect href="/settings" />;
  if (!layout)
    return (
      <SettingsLayout title="Accueil">
        <Text>Chargement…</Text>
      </SettingsLayout>
    );
  return <HomeLayoutEditor key={owner} initial={layout} save={save} close={() => router.back()} />;
}
