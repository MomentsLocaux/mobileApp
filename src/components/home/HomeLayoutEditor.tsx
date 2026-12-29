import React, { useState, useRef } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View, type LayoutRectangle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, typography } from '@/constants/theme';
import {
  allWidgets,
  moveWidget,
  presets,
  presetLayout,
  widgetRegistry,
  type Widget,
  type HomeLayout,
  type Preset,
} from '@/utils/home-preferences';
import { WidgetArt } from './WidgetArt';
function Action({ label, text, press }: { label: string; text: string; press: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={press} style={styles.button}>
      <Text style={styles.label}>{text}</Text>
    </Pressable>
  );
}

function WidgetTitle({ id }: { id: Widget }) {
  const name = widgetRegistry[id].name;
  return (
    <View style={styles.widgetTitle}>
      <WidgetArt id={id} mode="preview" />
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{name}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={'À quoi sert le widget ' + name + ' ?'}
        onPress={() => Alert.alert(name, widgetRegistry[id].description, [{ text: 'Compris' }])}
        style={styles.button}
      >
        <Text style={styles.help}>?</Text>
      </Pressable>
    </View>
  );
}

type Drag = { index: number; delta: number; target: number };

export function HomeLayoutEditor({
  initial,
  close,
  save,
}: {
  initial: HomeLayout;
  close: () => void;
  save: (layout: HomeLayout) => Promise<void>;
}) {
  const insets = useSafeAreaInsets();
  // Adopt remote changes until the first edit. Never replace an open draft.
  const [edited, setLayout] = useState<HomeLayout>();
  const layout = edited ?? initial;
  const [saving, setSaving] = useState(false);
  const draft = layout.order;
  const setDraft = (change: Widget[] | ((order: Widget[]) => Widget[])) =>
    setLayout((pending) => {
      const previous = pending ?? initial;
      const order = typeof change === 'function' ? change(previous.order) : change;
      return order === previous.order ? pending : { ...previous, custom: true, order };
    });
  const choose = (base: Preset) => {
    if (!layout.custom && base === layout.base) return;
    Alert.alert(
      'Appliquer « ' + presets[base].name + ' » ?',
      'Cette disposition remplacera tes choix. Tu pourras annuler avant d’enregistrer.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Appliquer', onPress: () => setLayout(presetLayout(base)) },
      ],
    );
  };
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
          paddingTop: insets.top + spacing.sm,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <View style={styles.toolbar}>
        <Action
          label="Annuler"
          text="Annuler"
          press={() => {
            if (!saving) close();
          }}
        />
        <Pressable
          accessibilityRole="button"
          disabled={saving || !edited}
          onPress={() => {
            setSaving(true);
            void save(layout)
              .then(close)
              .catch(() => {
                setSaving(false);
                Alert.alert('Enregistrement impossible', 'Réessaie dans un instant.');
              });
          }}
          style={({ pressed }) => [
            styles.button,
            styles.save,
            !edited && { opacity: 0.6 },
            pressed && { opacity: 0.8 },
          ]}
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
          Personnaliser mon accueil
        </Text>
        <View style={styles.presets}>
          {(['territory', 'daily'] as const).map((base) => {
            const active = !layout.custom && layout.base === base;
            const preset = presets[base];
            return (
              <Pressable
                key={base}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                accessibilityLabel={
                  preset.name + '. ' + preset.order.map((id) => widgetRegistry[id].name).join(', ')
                }
                style={[styles.preset, active && styles.target]}
                onPress={() => choose(base)}
              >
                <Text style={styles.label}>
                  {active ? '✓ ' : ''}
                  {preset.name}
                </Text>
                {preset.order.slice(0, 4).map((id) => (
                  <View key={id} style={styles.preview}>
                    <WidgetArt id={id} mode="header" />
                    <Text style={styles.small}>{widgetRegistry[id].name}</Text>
                  </View>
                ))}
                <Text style={styles.small}>+ {preset.order.length - 4} autres widgets</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.label}>
          {layout.custom ? 'Personnalisé' : presets[layout.base].name} · {draft.length} widget
          {draft.length === 1 ? '' : 's'} actif{draft.length === 1 ? '' : 's'}
        </Text>
        <Text style={styles.text}>Maintiens une ligne puis fais-la glisser, ou utilise les flèches.</Text>
        {draft.map((id, i) => {
          const name = widgetRegistry[id].name;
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
                <WidgetTitle id={id} />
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
                  <Action
                    label={'Retirer ' + name}
                    text="−"
                    press={() => setDraft(draft.filter((x) => x !== id))}
                  />
                </View>
              </View>
            </GestureDetector>
          );
        })}
        {draft.length < allWidgets.length && <Text style={styles.title}>Widgets désactivés</Text>}
        {allWidgets
          .filter((id) => !draft.includes(id))
          .map((id) => (
            <View key={id} style={styles.row}>
              <WidgetTitle id={id} />
              <Action
                label={'Ajouter ' + widgetRegistry[id].name}
                text="+"
                press={() => setDraft([...draft, id])}
              />
            </View>
          ))}
        {layout.custom && (
          <Action
            label="Rétablir la disposition"
            text={'Rétablir « ' + presets[layout.base].name + ' »'}
            press={() => choose(layout.base)}
          />
        )}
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

  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  preset: {
    flexBasis: 142,
    flexGrow: 1,
    borderRadius: 18,
    backgroundColor: colors.brand.surface,
    borderWidth: 2,
    borderColor: colors.brand.line,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  preview: { minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.sm, paddingVertical: 4 },
  small: { ...typography.caption, color: colors.brand.text, fontWeight: '600' },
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
