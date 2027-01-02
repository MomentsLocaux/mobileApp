import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { borderRadius, colors, spacing, typography } from '@/constants/theme';

export function LumiaComposer({ draft, setDraft, busy, exhausted, send }: {
  draft: string; setDraft: (value: string) => void;
  busy: boolean; exhausted: boolean; send: () => void;
}) {
  return (
    <>
      <Text style={styles.legalHint}>
        Messages transmis temporairement à OpenAI. Pas d’historique sur nos serveurs.
      </Text>
      <View style={styles.composer}>
        <TextInput
          style={styles.input}
          placeholder="Ex. comment ouvrir la carte, ou concert à Lyon"
          placeholderTextColor={colors.brand.textSecondary}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={() => {
            void send();
          }}
          returnKeyType="send"
          editable={!busy && !exhausted}
        />
        <Pressable
          style={[
            styles.send,
            (!draft.trim() || busy || exhausted) && styles.sendDisabled,
          ]}
          onPress={() => {
            void send();
          }}
          disabled={!draft.trim() || busy || exhausted}
          accessibilityRole="button"
          accessibilityLabel="Envoyer"
        >
          {busy ? (
            <ActivityIndicator color={colors.brand.onAccent} size="small" />
          ) : (
            <Text style={styles.sendText}>OK</Text>
          )}
        </Pressable>
      </View>
    </>
  );
}

export const chatBubbleStyles = StyleSheet.create({
  bubble: {
    maxWidth: '92%',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    gap: spacing.xs,
  },
  bubbleLumia: {
    alignSelf: 'flex-start',
    backgroundColor: colors.brand.surface,
    borderWidth: 1,
    borderColor: colors.neutral[200],
  },
  bubbleUser: {
    alignSelf: 'flex-end',
    backgroundColor: colors.brand.secondary,
  },
  bubbleText: {
    ...typography.body,
    color: colors.brand.text,
    lineHeight: 22,
  },
  bubbleUserText: {
    ...typography.body,
    color: colors.brand.onAccent,
    lineHeight: 22,
  },
  lumiaTag: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lumiaTagAvatar: {
    width: 16,
    height: 16,
    borderRadius: 8,
    overflow: 'hidden',
  },
  lumiaTagText: { ...typography.caption, color: colors.brand.textSecondary, fontWeight: '600' },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
});

const styles = StyleSheet.create({
  legalHint: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    textAlign: 'center',
  },
  composer: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minHeight: 48,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.brand.surface,
    borderWidth: 1,
    borderColor: colors.neutral[200],
    color: colors.brand.text,
    fontSize: 16,
  },
  send: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: colors.brand.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  sendDisabled: { opacity: 0.45 },
  sendText: { ...typography.bodyBold, color: colors.brand.onAccent },
});
