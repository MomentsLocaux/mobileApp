import { useLumiaTourTarget } from '@/hooks/useLumiaTourTarget';
import { WidgetArt } from './WidgetArt';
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
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, typography } from '@/constants/theme';
import {
  allWidgets,
  defaultWidgets,
  maxWidgets,
  moveWidget,
  visibleWidgets,
  widgetNames,
  widgetDescriptions,
  type Widget,
} from '@/utils/home-preferences';

type Props = {
  order: Widget[];
  save: (ids: Widget[]) => void;
  slots: Partial<Record<Widget, React.ReactNode>>;
};
const mini = new Set<Widget>(['today', 'free', 'recent', 'weather']);

export function HomeDashboard({ order, save, slots }: Props) {
  const widgetsTarget = useLumiaTourTarget('widgets');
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
      <Pressable
        ref={widgetsTarget.ref}
        onLayout={widgetsTarget.onLayout}
        collapsable={false}
        style={styles.button}
        accessibilityRole="button"
        onPress={() => setEditing(true)}
      >
        <Text style={styles.label}>Personnaliser mon accueil</Text>
      </Pressable>
      {rows.map((row) =>
        mini.has(row[0]) ? (
          <View key={row.join('-')} style={styles.tiles}>
            {row.map((id) => (
              <View key={id} style={styles.tile}>
                <WidgetArt id={id} />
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

function WidgetTitle({ id, waiting }: { id: Widget; waiting?: boolean }) {
  const name = widgetNames[id];
  return (
    <View style={styles.widgetTitle}>
      <WidgetArt id={id} mode="preview" />
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{name}</Text>
        {waiting && <Text style={styles.text}>En attente de contenu</Text>}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={'À quoi sert le widget ' + name + ' ?'}
        onPress={() => Alert.alert(name, widgetDescriptions[id], [{ text: 'Compris' }])}
        style={styles.button}
      >
        <Text style={styles.help}>?</Text>
      </Pressable>
    </View>
  );
}

type Drag = { index: number; delta: number; target: number };
type EditorProps = Props & { close: () => void };

function Editor(props: EditorProps) {
  // A native modal has its own window. Seed it from the screen until its first layout.
  const screen = useSafeAreaInsets();
  return (
    <Modal
      visible
      presentationStyle="fullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={props.close}
    >
      <SafeAreaProvider>
        <GestureHandlerRootView style={styles.root}>
          <EditorContent {...props} screenTop={screen.top} />
        </GestureHandlerRootView>
      </SafeAreaProvider>
    </Modal>
  );
}

function EditorContent({ order, slots, save, close, screenTop }: EditorProps & { screenTop: number }) {
  const insets = useSafeAreaInsets();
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
    <View
      style={[
        styles.root,
        {
          paddingTop: Math.max(insets.top, screenTop) + spacing.sm,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <View style={styles.toolbar}>
        <Action label="Annuler" text="Annuler" press={close} />
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            save(draft);
            close();
          }}
          style={({ pressed }) => [styles.button, styles.save, pressed && { opacity: 0.8 }]}
        >
          <Text style={styles.saveLabel}>Enregistrer</Text>
        </Pressable>
      </View>
      <ScrollView
        ref={scroll}
        scrollEnabled={!drag}
        scrollEventThrottle={16}
        onScroll={(e) => {
          offset.current = e.nativeEvent.contentOffset.y;
        }}
        onLayout={() =>
          scroll.current?.getNativeScrollRef()?.measureInWindow((_, y, __, height) => {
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
                <WidgetTitle id={id} waiting={!slots[id]} />
                <View style={styles.controls}>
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
              </View>
            </GestureDetector>
          );
        })}
        <Text style={styles.title}>Ajouter un widget</Text>
        {draft.length === maxWidgets && (
          <Text style={styles.text}>Retire un widget pour en ajouter un autre.</Text>
        )}
        {allWidgets
          .filter((id) => !draft.includes(id))
          .map((id) => (
            <View key={id} style={styles.row}>
              <WidgetTitle id={id} />
              {draft.length < maxWidgets && (
                <Action
                  label={'Ajouter ' + widgetNames[id]}
                  text="+"
                  press={() => setDraft([...draft, id])}
                />
              )}
            </View>
          ))}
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.brand.page },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.brand.line,
  },
  save: { borderRadius: 24, backgroundColor: colors.brand.secondary, paddingHorizontal: spacing.md },
  saveLabel: { ...typography.subtitle, color: colors.brand.onAccent },
  body: { padding: spacing.md, gap: spacing.sm },
  tiles: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.l },
  tile: {
    flex: 1,
    minHeight: 138,
    backgroundColor: colors.brand.surface,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'stretch',
    overflow: 'hidden',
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
  widgetTitle: { flexDirection: 'row', alignItems: 'center', flexGrow: 1, flexBasis: 218 },
  controls: { flexDirection: 'row', marginLeft: 'auto', flexWrap: 'wrap' },
  help: {
    ...typography.subtitle,
    color: colors.brand.text,
    backgroundColor: colors.brand.surfaceMuted,
    textAlign: 'center',
    minWidth: 28,
    lineHeight: 28,
    borderRadius: 14,
    overflow: 'hidden',
  },
  row: {
    flexWrap: 'wrap',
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
