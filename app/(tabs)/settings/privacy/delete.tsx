import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { AlertTriangle } from 'lucide-react-native';
import { SettingsLayout } from '@/components/settings/SettingsLayout';
import { SettingsSectionCard } from '@/components/settings/SettingsSectionCard';
import { Button } from '@/components/ui/Button';
import { colors, spacing, typography } from '@/constants/theme';
import { clearLivedIds } from '@/services/agenda-memories';
import { AuthService } from '@/services/auth.service';
import { suspendNotificationRouting } from '@/services/notification-intent';
import { useAuthStore } from '@/state/auth';

export default function DeleteAccountScreen() {
  const router = useRouter();
  const resetAuth = useAuthStore((state) => state.reset);
  const [deleting, setDeleting] = useState(false);

  const runDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    const owner = useAuthStore.getState().session?.user.id;
    const result = await AuthService.requestAccountDeletion();
    setDeleting(false);

    if (!result.success) {
      Alert.alert(
        'Suppression impossible',
        result.error || 'Une erreur est survenue. Réessayez ou contactez le support.'
      );
      return;
    }

    if (owner) void clearLivedIds(owner).catch(() => console.warn('Nettoyage des souvenirs locaux indisponible'));
    resetAuth();
    suspendNotificationRouting();
    Alert.alert(
      'Compte supprimé',
      'Votre compte et vos données personnelles ont été traités. Vous allez être déconnecté.',
      [{ text: 'OK', onPress: () => router.replace('/auth/login' as any) }]
    );
  };

  const confirmDelete = () => {
    Alert.alert(
      'Supprimer définitivement',
      'Cette action est définitive. Vos données privées seront supprimées, vos contenus publics seront anonymisés et vous serez déconnecté.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Supprimer définitivement', style: 'destructive', onPress: runDelete },
      ]
    );
  };

  return (
    <SettingsLayout title="Supprimer mon compte">
      <SettingsSectionCard title="Supprimer mon compte" icon={AlertTriangle}>
        <View style={styles.dangerBlock}>
          <AlertTriangle size={24} color={colors.error[500]} />
          <Text style={styles.dangerTitle}>Action définitive</Text>
          <Text style={styles.dangerText}>
            Vos données privées seront supprimées. Les contenus publics nécessaires à la continuité du service seront anonymisés.
          </Text>
        </View>
        <View style={styles.actions}>
          <Button title="Annuler" variant="secondary" onPress={() => router.back()} disabled={deleting} />
          <Button
            title="Supprimer définitivement"
            variant="danger"
            onPress={confirmDelete}
            loading={deleting}
          />
        </View>
      </SettingsSectionCard>
    </SettingsLayout>
  );
}

const styles = StyleSheet.create({
  dangerBlock: {
    marginTop: spacing.sm,
    paddingVertical: spacing.md,
    gap: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(239,68,68,0.45)',
  },
  dangerTitle: {
    ...typography.h4,
    color: colors.error[500],
  },
  dangerText: {
    ...typography.body,
    color: colors.brand.textSecondary,
  },
  actions: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
});
