import { Alert, Linking, Platform } from 'react-native';

export function showProximityPermissionDialog(source: 'onboarding' | 'settings') {
  const onboarding = source === 'onboarding';
  const path = Platform.OS === 'android'
    ? '« Autorisations » → « Localisation » → « Toujours autoriser ».'
    : '« Localisation » → « Toujours ».';
  const instructions = onboarding
    ? `Dans les réglages de Moments Locaux, choisis ${path}`
    : `Dans les réglages de Moments Locaux, choisissez ${path}`;
  Alert.alert(
    onboarding ? 'La position en arrière-plan reste désactivée' : 'Autoriser la localisation en arrière-plan ?',
    onboarding
      ? `Pour recevoir les alertes à proximité quand l’application est fermée, il reste une autorisation à accorder. ${instructions} Tu peux aussi continuer sans ces alertes.`
      : `Pour recevoir les alertes à proximité même quand l’application est fermée, Moments Locaux a besoin de votre position en arrière-plan. ${instructions} Revenez ensuite activer cette option.`,
    [
      { text: onboarding ? 'Pas maintenant' : 'Annuler', style: 'cancel' },
      {
        text: 'Ouvrir les réglages',
        onPress: async () => {
          try {
            await Linking.openSettings();
          } catch {
            Alert.alert(
              'Impossible d’ouvrir les réglages',
              instructions,
            );
          }
        },
      },
    ],
  );
}
