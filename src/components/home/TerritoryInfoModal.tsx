import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, shadows, spacing, typography } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/useReduceMotion';

type Props = {
  title: string;
  visible: boolean;
  fullScreen?: boolean;
  onClose: () => void;
  children: React.ReactNode;
};

export function TerritoryInfoModal({ title, visible, onClose, children, fullScreen }: Props) {
  const reduceMotion = useReduceMotion();
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      {fullScreen ? children : (
        <View style={styles.overlay}>
          <Pressable accessible={false} style={styles.backdrop} onPress={onClose} />
          <View style={styles.dialog} accessibilityViewIsModal onAccessibilityEscape={onClose}>
            <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets style={styles.scroll} contentContainerStyle={styles.content} bounces={false}>
              <Text accessibilityRole="header" style={styles.title}>{title}</Text>
              {children}
            </ScrollView>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.close}>
              <Text style={styles.closeLabel}>Fermer</Text>
            </Pressable>
          </View>
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.l,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(26, 51, 41, 0.18)',
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '82%',
    backgroundColor: colors.brand.surface,
    borderRadius: 24,
    padding: spacing.l,
    ...shadows.lg,
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  content: {
    gap: spacing.sm,
  },
  title: {
    ...typography.h4,
    color: colors.brand.text,
  },
  close: {
    marginTop: spacing.md,
    backgroundColor: colors.brand.secondary,
    borderRadius: 16,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeLabel: {
    ...typography.body,
    color: colors.brand.onAccent,
    fontWeight: '700',
  },
});
