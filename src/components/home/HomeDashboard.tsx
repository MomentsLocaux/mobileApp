import React, { useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutRectangle,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, typography } from '@/constants/theme';
import {
  allWidgets,
  defaultWidgets,
  maxWidgets,
  moveWidget,
  visibleWidgets,
  widgetNames,
  type Widget,
} from '@/utils/home-preferences';

type Props = {
  order: Widget[];
  save: (ids: Widget[]) => void;
  slots: Partial<Record<Widget, React.ReactNode>>;
};
const mini = new Set<Widget>(['today', 'free', 'recent', 'weather']);

export function HomeDashboard({ order, save, slots }: Props) {
  const [editing, setEditing] = useState(false);
  const { fontScale } = useWindowDimensions();
  const ids = visibleWidgets(order, (id) => Boolean(slots[id]));
  const rows: Widget[][] = [];
  for (const id of ids) {
    const last = rows[rows.length - 1];
    if (fontScale <= 1.25 && mini.has(id) && last?.length === 1 && mini.has(last[0])) last.push(id);
    else rows.push([id]);
  }
  return (
    <>
      <Pressable style={styles.button} accessibilityRole="button" onPress={() => setEditing(true)}>
        <Text style={styles.label}>Personnaliser mon accueil</Text>
      </Pressable>
      {rows.map((row) =>
        mini.has(row[0]) ? (
          <View key={row.join('-')} style={styles.tiles}>
            {row.map((id) => (
              <View key={id} style={styles.tile}>
                {slots[id]}
              </View>
            ))}
          </View>
        ) : (
          <React.Fragment key={row[0]}>{slots[row[0]]}</React.Fragment>
        ),
      )}
      {editing && <Editor order={order} slots={slots} save={save} close={() => setEditing(false)} />}
    </>
  );
}

function Action({ label, text, press }: { label: string; text: string; press: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={press} style={styles.button}>
      <Text style={styles.label}>{text}</Text>
    </Pressable>
  );
}

type Drag = { index: number; delta: number; target: number };
function Editor({ order, slots, save, close }: Props & { close: () => void }) {
  const [draft, setDraft] = useState(order);
  const [drag, setDrag] = useState<Drag>();
  const scroll = useRef<ScrollView>(null);
  const boxes = useRef<Partial<Record<Widget, LayoutRectangle>>>({});
  const offset = useRef(0);
  const start = useRef(0);
  const target = useRef(-1);
  const frame = useRef<number | undefined>(undefined);
  const bounds = useRef({ top: 0, height: 0, content: 0 });
  React.useEffect(
    () => () => {
      if (frame.current != null) cancelAnimationFrame(frame.current);
    },
    [],
  );
  const gesture = (index: number) =>
    Gesture.Pan()
      .activateAfterLongPress(400)
      .failOffsetX([-8, 8])
      .failOffsetY([-8, 8])
      .maxPointers(1)
      .runOnJS(true)
      .onStart(() => {
        start.current = offset.current;
        target.current = index;
        setDrag({ index, target: index, delta: 0 });
      })
      .onUpdate((event) => {
        if (frame.current != null) cancelAnimationFrame(frame.current);
        const box = boxes.current[draft[index]];
        if (!box) return;
        const update = () => {
          const { top, height, content } = bounds.current;
          const speed = event.absoluteY < top + 55 ? -5 : event.absoluteY > top + height - 55 ? 5 : 0;
          const y = Math.max(0, Math.min(content - height, offset.current + speed));
          if (speed && y !== offset.current) {
            scroll.current?.scrollTo({ y, animated: false });
            frame.current = requestAnimationFrame(update);
          }
          const delta = event.translationY + offset.current - start.current;
          const center = box.y + box.height / 2 + delta;
          let nearest = Infinity;
          draft.forEach((id, i) => {
            const layout = boxes.current[id];
            if (!layout) return;
            const distance = Math.abs(center - layout.y - layout.height / 2);
            if (distance < nearest) {
              nearest = distance;
              target.current = i;
            }
          });
          setDrag({ index, delta, target: target.current });
        };
        update();
      })
      .onFinalize((_, success) => {
        if (frame.current != null) cancelAnimationFrame(frame.current);
        if (success) setDraft((ids) => moveWidget(ids, index, target.current));
        setDrag(undefined);
      });

  return (
    <Modal visible onRequestClose={close}>
      <GestureHandlerRootView style={styles.root}>
        <SafeAreaView style={styles.root}>
          <View style={styles.row}>
            <Action label="Annuler" text="Annuler" press={close} />
            <Action
              label="Enregistrer"
              text="Enregistrer"
              press={() => {
                save(draft);
                close();
              }}
            />
          </View>
          <ScrollView
            ref={scroll}
            scrollEnabled={!drag}
            scrollEventThrottle={16}
            onScroll={(e) => {
              offset.current = e.nativeEvent.contentOffset.y;
            }}
            onLayout={(event) =>
              event.currentTarget.measureInWindow((_, y, __, height) => {
                bounds.current.top = y;
                bounds.current.height = height;
              })
            }
            onContentSizeChange={(_, height) => {
              bounds.current.content = height;
            }}
            contentContainerStyle={styles.body}
          >
            <Text style={styles.title} accessibilityRole="header">
              Mon accueil · {draft.length}/{maxWidgets}
            </Text>
            <Text style={styles.text}>Maintiens une ligne puis fais-la glisser, ou utilise les flèches.</Text>
            {draft.map((id, i) => {
              const name = widgetNames[id];
              return (
                <GestureDetector key={id} gesture={gesture(i)}>
                  <View
                    collapsable={false}
                    onLayout={(e) => {
                      boxes.current[id] = e.nativeEvent.layout;
                    }}
                    style={[
                      styles.row,
                      drag?.target === i && styles.target,
                      drag?.index === i && {
                        zIndex: 2,
                        elevation: 5,
                        transform: [{ translateY: drag.delta }],
                      },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.label}>{name}</Text>
                      {!slots[id] && <Text style={styles.text}>En attente de contenu</Text>}
                    </View>
                    {i > 0 && (
                      <Action
                        label={'Monter ' + name}
                        text="↑"
                        press={() => setDraft(moveWidget(draft, i, i - 1))}
                      />
                    )}
                    {i < draft.length - 1 && (
                      <Action
                        label={'Descendre ' + name}
                        text="↓"
                        press={() => setDraft(moveWidget(draft, i, i + 1))}
                      />
                    )}
                    {draft.length > 1 && (
                      <Action
                        label={'Retirer ' + name}
                        text="−"
                        press={() => setDraft(draft.filter((x) => x !== id))}
                      />
                    )}
                  </View>
                </GestureDetector>
              );
            })}
            <Text style={styles.title}>Ajouter un widget</Text>
            {draft.length === maxWidgets ? (
              <Text style={styles.text}>Retire un widget pour en ajouter un autre.</Text>
            ) : (
              allWidgets
                .filter((id) => !draft.includes(id))
                .map((id) => (
                  <Action
                    key={id}
                    label={'Ajouter ' + widgetNames[id]}
                    text={'+  ' + widgetNames[id]}
                    press={() => setDraft([...draft, id])}
                  />
                ))
            )}
            <Action
              label="Rétablir la disposition"
              text="Rétablir la disposition"
              press={() =>
                Alert.alert(
                  'Rétablir les cinq widgets de départ ?',
                  'Tu pourras encore annuler avant d’enregistrer.',
                  [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Rétablir', onPress: () => setDraft(defaultWidgets) },
                  ],
                )
              }
            />
          </ScrollView>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.brand.page },
  body: { padding: spacing.md, gap: spacing.sm },
  tiles: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.l },
  tile: {
    flex: 1,
    minHeight: 112,
    backgroundColor: colors.brand.surface,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'stretch',
    padding: spacing.sm,
  },
  button: {
    minHeight: 48,
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  label: { ...typography.subtitle, color: colors.brand.text },
  text: { ...typography.body, color: colors.brand.textSecondary },
  title: { ...typography.h2, color: colors.brand.text },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.sm,
    backgroundColor: colors.brand.surface,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.brand.surface,
  },
  target: { borderColor: colors.brand.secondary },
});
