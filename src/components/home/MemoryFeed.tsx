import React, { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, Images, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { colors, spacing, typography } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import type { TerritoryMemory } from '@/services/territory-signals.service';

type Props = {
  memories: TerritoryMemory[];
  onClose: () => void;
  onOpen: (memory: TerritoryMemory) => void;
};

function Page({ item, height, onOpen }: { item: TerritoryMemory; height: number; onOpen: Props['onOpen'] }) {
  const [failed, setFailed] = useState(false);
  const reactions = [
    [item.loveCount, '❤️'], [item.applauseCount, '👏'], [item.fireCount, '🔥'], [item.commentCount, '💬'],
  ].filter(([count]) => Number(count) > 0).map(([count, icon]) => icon + ' ' + count);
  return (
    <View style={[styles.page, { height }]}>
      <Pressable style={styles.media} accessibilityRole="button" accessibilityLabel={'Ouvrir le souvenir. ' + item.title}
        onPress={() => onOpen(item)}>
        {failed ? <Images color={colors.brand.surface} size={40} /> :
          <EventCoverImage uri={item.imageUrl} recyclingKey={item.postId} variant="detail" contentFit="contain"
            style={StyleSheet.absoluteFill} onError={() => setFailed(true)} />}
      </Pressable>
      <View style={styles.copy}>
        <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
        <Text style={styles.meta}>{new Date(item.publishedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</Text>
        <View style={styles.row}>
          {reactions.length > 0 && <Text style={styles.reactions}>{reactions.join('   ')}</Text>}
          <Pressable style={styles.action} accessibilityRole="button" onPress={() => onOpen(item)}>
            <Text style={styles.label}>Voir l’album</Text><ArrowRight size={17} color={colors.brand.text} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export function MemoryFeed({ memories, onClose, onOpen }: Props) {
  const [height, setHeight] = useState(0);
  const [index, setIndex] = useState(0);
  const safe = useSafeAreaInsets();
  const reduced = useReduceMotion();
  return (
    <Modal visible animationType={reduced ? 'none' : 'fade'} onRequestClose={onClose}>
      <View style={[styles.screen, { paddingTop: safe.top, paddingBottom: safe.bottom }]} onAccessibilityEscape={onClose}>
        <View style={styles.top}>
          <Text style={styles.title} accessibilityRole="header">Moments vécus</Text>
          <Text style={styles.meta}>{Math.min(index + 1, memories.length)} / {memories.length}</Text>
          <Pressable style={styles.close} accessibilityLabel="Fermer les moments vécus" accessibilityRole="button" onPress={onClose}>
            <X color={colors.brand.surface} size={24} />
          </Pressable>
        </View>
        <View style={styles.viewport} onLayout={e => setHeight(e.nativeEvent.layout.height)}>
          {height > 0 && <FlatList
            key={height} data={memories} keyExtractor={item => item.postId} pagingEnabled
            initialNumToRender={2} windowSize={3} maxToRenderPerBatch={2}
            initialScrollIndex={Math.min(index, memories.length - 1)}
            getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
            onMomentumScrollEnd={e => setIndex(Math.max(0, Math.round(e.nativeEvent.contentOffset.y / height)))}
            renderItem={({ item }) => <Page item={item} height={height} onOpen={onOpen} />}
          />}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.brand.ink },
  viewport: { flex: 1 },
  top: { paddingLeft: spacing.l, paddingRight: spacing.sm, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 },
  close: { marginLeft: 'auto', width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  page: { justifyContent: 'center' },
  media: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  copy: { gap: 6, padding: spacing.l },
  title: { ...typography.h5, flexShrink: 1, color: colors.brand.surface },
  meta: { ...typography.bodySmall, color: colors.brand.surfaceMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  reactions: { ...typography.label, color: colors.brand.surface },
  action: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, minHeight: 44, backgroundColor: colors.brand.secondary, borderRadius: 24 },
  label: { ...typography.label, color: colors.brand.onAccent },
});
