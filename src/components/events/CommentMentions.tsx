import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useRouter } from 'expo-router';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { colors, typography } from '@/constants/theme';
import { features } from '@/config/features';
import { CommentsService } from '@/services/comments.service';
import { editMentions, insertMention, MAX_MENTIONS, mentionQuery, validMentions, type Mention, type MentionFriend } from '@/utils/comment-mentions';

type Props = TextInputProps & {
  value: string;
  onChangeText: (text: string) => void;
  mentions: Mention[];
  onMentionsChange: (mentions: Mention[]) => void;
  inline?: boolean;
};

export function MentionInput({ value, mentions, onMentionsChange, onChangeText, inline, ...props }: Props) {
  const input = useRef<TextInput>(null);
  const [caret, setCaret] = useState(value.length);
  const [active, setActive] = useState(false);
  const [results, setResults] = useState<{ query: string; friends: MentionFriend[]; error: boolean }>();
  const candidate = active && features.socialPeers && props.editable !== false ? mentionQuery(value, caret) : null;
  const token = candidate && !mentions.some(m => m.start === Array.from(value.slice(0, candidate.start)).length)
    ? candidate : null;
  const query = token?.query.trim();
  const full = mentions.length >= MAX_MENTIONS;
  useEffect(() => {
    if (query == null || full) { setResults(undefined); return; }
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const friends = await CommentsService.mentionFriends(query);
        if (live) setResults({ query, friends, error: false });
      } catch {
        if (live) setResults({ query, friends: [], error: true });
      }
    }, 220);
    return () => { live = false; clearTimeout(timer); };
  }, [query, full]);

  const choose = (friend: MentionFriend) => {
    if (!token) return;
    const next = insertMention(value, mentions, token, friend);
    if (!next) return;
    if (next.value.length > (props.maxLength ?? 4000)) {
      Alert.alert('Commentaire trop long', 'Raccourcis ton texte pour ajouter cette mention.');
      return;
    }
    onMentionsChange(next.mentions);
    onChangeText(next.value);
    setActive(false);
    setCaret(next.caret);
    requestAnimationFrame(() => { input.current?.focus(); input.current?.setSelection?.(next.caret, next.caret); });
  };
  const current = results?.query === query ? results : undefined;
  return (
    <View style={inline && styles.inline}>
      {token && <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="always" style={styles.suggestions}>
        {full || !current?.friends.length ? <Text style={styles.note}>
          {full ? '5 mentions maximum' : !current ? 'Recherche…' : current.error ? 'Mentions indisponibles' : 'Aucun ami trouvé'}
        </Text> : current.friends.map(friend => (
          <Pressable key={friend.id} accessibilityRole="button" accessibilityLabel={'Mentionner ' + friend.display_name}
            onPress={() => choose(friend)} style={styles.friend}>
            <UserAvatar uri={friend.avatar_url} name={friend.display_name} size={28} />
            <Text style={styles.name} numberOfLines={1}>{friend.display_name}</Text>
          </Pressable>
        ))}
      </ScrollView>}
      <TextInput {...props} ref={input} value={value}
        onBlur={e => {
          // A suggestion can take focus before its press is delivered.
          props.onBlur?.(e);
          requestAnimationFrame(() => { if (!input.current?.isFocused?.()) setActive(false); });
        }}
        onSelectionChange={e => {
          const { start, end } = e.nativeEvent.selection;
          setCaret(start);
          setActive(start === end && input.current?.isFocused?.() !== false);
        }}
        onChangeText={text => {
          onMentionsChange(editMentions(value, text, mentions));
          setCaret(Math.max(0, caret + text.length - value.length));
          setActive(true);
          onChangeText(text);
        }} />
    </View>
  );
}

export function MentionText({ comment, onNavigate }: {
  comment: { message: string; mentions?: Mention[] }; onNavigate?: () => void;
}) {
  const router = useRouter();
  if (!features.socialPeers || !comment.mentions?.length) return <>{comment.message}</>;
  const chars = Array.from(comment.message);
  let cursor = 0;
  const parts = validMentions(comment.message, comment.mentions).map(m => {
    const plain = chars.slice(cursor, m.start).join('');
    cursor = m.start + Array.from(m.name).length + 1;
    return <React.Fragment key={m.start}>{plain}<Text style={styles.link} accessibilityRole="link"
      onPress={e => { e.stopPropagation(); onNavigate?.(); router.push(`/community/${m.id}` as never); }}>@{m.name}</Text></React.Fragment>;
  });
  return <>{parts}{chars.slice(cursor).join('')}</>;
}

const styles = StyleSheet.create({
  inline: { flex: 1 },
  suggestions: { maxHeight: 140, flexGrow: 0, backgroundColor: colors.brand.surface, borderRadius: 16, paddingHorizontal: 10, marginBottom: 6 },
  friend: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  name: { ...typography.label, flexShrink: 1, color: colors.brand.text },
  note: { ...typography.bodySmall, paddingVertical: 10, color: colors.brand.textSecondary },
  link: { ...typography.label, color: colors.primary[800], textDecorationLine: 'underline' },
});
