import React, { useRef, useState } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useFocusEffect } from '@react-navigation/native';
import { haptics } from '@/utils/haptics';
import {
  Alert,
  Animated,
  type LayoutRectangle,
  type ScrollView,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { colors, spacing, typography } from '@/constants/theme';
import {
  moveWidget,
  widgetAtPoint,
  visibleWidgets,
  widgetRegistry,
  type Widget,
} from '@/utils/home-preferences';
import { WidgetArt } from './WidgetArt';

type Props = {
  order: Widget[];
  slots: Record<Widget, React.ReactNode>;
  scroll: React.RefObject<ScrollView | null>;
  viewport: React.RefObject<{ top: number; height: number; content: number }>;
  onDragging: (active: boolean) => void;
  onReorder?: (order: Widget[]) => Promise<void>;
  onActivityBounds: (y: number, height: number) => void;
};
class WidgetBoundary extends React.Component<{ id: Widget; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <Pressable
        style={styles.retry}
        accessibilityRole="button"
        onPress={() => this.setState({ failed: false })}
      >
        <Text style={styles.label}>{widgetRegistry[this.props.id].name} · Réessayer</Text>
      </Pressable>
    ) : (
      this.props.children
    );
  }
}
const DRAG_THRESHOLD = 10;

type Drag = {
  moved: boolean;
  id: Widget;
  target: Widget;
  start: number;
  top?: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  absoluteY: number;
  frame?: number;
};

export function HomeDashboard({
  order,
  slots,
  scroll,
  viewport,
  onDragging,
  onReorder,
  onActivityBounds,
}: Props) {
  const { fontScale } = useWindowDimensions();
  const mini = (id: Widget) => widgetRegistry[id].format === 'tile';
  const visible = visibleWidgets(order, (id) => Boolean(slots[widgetRegistry[id].slot]));
  const rows: Widget[][] = [];
  for (const id of visible) {
    const last = rows[rows.length - 1];
    if (fontScale <= 1.25 && mini(id) && last?.length === 1 && mini(last[0])) last.push(id);
    else rows.push([id]);
  }

  const boxes = useRef<Partial<Record<Widget, LayoutRectangle>>>({});
  const gridTop = useRef(0);
  const drag = useRef<Drag | null>(null);
  const position = useRef(new Animated.ValueXY()).current;
  const [marker, setMarker] = useState<{ id: Widget; target: Widget }>();
  const [saving, setSaving] = useState(false);

  const cancel = React.useCallback(() => {
    const current = drag.current;
    if (!current) return;
    if (current.frame != null) cancelAnimationFrame(current.frame);
    drag.current = null;
    setMarker(undefined);
    onDragging(false);
  }, [onDragging]);
  // A refresh, a changed column count or navigation can remove the active detector.
  const signature = JSON.stringify([order, rows]);
  React.useEffect(() => cancel, [cancel, signature]);
  useFocusEffect(React.useCallback(() => cancel, [cancel]));

  const update = (current: Drag) => {
    if (drag.current !== current) return;
    const view = viewport.current;
    const top = current.top;
    if (top != null) {
      const edge = Math.min(64, view.height / 4);
      const local = current.absoluteY - top;
      const speed = Math.max(
        -7,
        Math.min(7, (local < edge ? local - edge : Math.max(0, local - view.height + edge)) / 7),
      );
      const next = Math.max(0, Math.min(view.content - view.height, view.top + speed));
      if (speed && view.content > view.height && Math.abs(next - view.top) > 0.1) {
        scroll.current?.scrollTo({ y: next, animated: false });
        current.frame = requestAnimationFrame(() => update(current));
      }
    }
    const dy = current.dy + view.top - current.start;
    position.setValue({ x: current.dx, y: dy });
    const target = widgetAtPoint(visible, boxes.current, current.x + current.dx, current.y + dy);
    if (target && target !== current.target) {
      current.target = target;
      setMarker({ id: current.id, target });
      haptics.selection();
    }
  };

  const saveOrder = (next: Widget[], errorTitle: string) => {
    if (!onReorder || saving || next === order) return;
    setSaving(true);
    void onReorder(next)
      .catch(() => Alert.alert(errorTitle, 'Ton accueil a conservé sa disposition précédente.'))
      .finally(() => setSaving(false));
  };

  const confirmRemoval = (id: Widget) => {
    Alert.alert(
      'Retirer « ' + widgetRegistry[id].name + ' » de l’accueil ?',
      'Tu pourras le remettre dans Personnaliser mon accueil, sous « Widgets désactivés ».',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Retirer',
          style: 'destructive',
          onPress: () => saveOrder(order.filter((widget) => widget !== id), 'Retrait impossible'),
        },
      ],
    );
  };

  const gesture = (id: Widget) =>
    Gesture.Pan()
      // The thumbnails own their long press. Only the heading moves this widget.
      .hitSlop(id === 'publications' ? { top: 0, height: 58 } : 0)
      .enabled(!!onReorder && !saving)
      .activateAfterLongPress(400)
      .failOffsetX([-9, 9])
      .failOffsetY([-9, 9])
      .maxPointers(1)
      .runOnJS(true)
      .onStart((event) => {
        const box = boxes.current[id];
        if (!box || drag.current) return;
        const current: Drag = {
          id,
          target: id,
          moved: false,
          start: viewport.current.top,
          x: box.x + event.x,
          y: box.y + event.y,
          dx: 0,
          dy: 0,
          absoluteY: event.absoluteY,
        };
        drag.current = current;
        scroll.current?.getNativeScrollRef()?.measureInWindow((_, y) => {
          current.top = y;
        });
        position.setValue({ x: 0, y: 0 });
        onDragging(true);
        setMarker({ id, target: id });
        haptics.light();
      })
      .onUpdate((event) => {
        const current = drag.current;
        if (!current || current.id !== id) return;
        // Once a drag starts, returning to the origin must never request removal.
        if (!current.moved) {
          if (Math.hypot(event.translationX, event.translationY) <= DRAG_THRESHOLD) return;
          current.moved = true;
        }
        if (visible.length === 1) return;
        if (current.frame != null) cancelAnimationFrame(current.frame);
        current.dx = event.translationX;
        current.dy = event.translationY;
        current.absoluteY = event.absoluteY;
        update(current);
      })
      .onFinalize((event, success) => {
        const current = drag.current;
        if (!current || current.id !== id) return;
        cancel();
        if (!success || !onReorder) return;
        if (!current.moved) {
          if (Math.hypot(event.translationX, event.translationY) <= DRAG_THRESHOLD) confirmRemoval(id);
          return;
        }
        saveOrder(moveWidget(order, order.indexOf(id), order.indexOf(current.target)), 'Déplacement impossible');
      });

  const render = (id: Widget, paired: boolean, right: boolean) => {
    const lifted = marker?.id === id;
    const target = marker?.target === id && !lifted;
    const after = marker && order.indexOf(marker.id) < order.indexOf(id);
    return (
      <GestureDetector gesture={gesture(id)} key={id}>
        <Animated.View
          collapsable={false}
          onLayout={({ nativeEvent: { layout } }) => {
            // All hit boxes are direct children of the same grid, including paired tiles.
            boxes.current[id] = layout;
            if (id === 'activity') onActivityBounds(gridTop.current + layout.y, layout.height);
          }}
          style={[
            styles.cell,
            mini(id) && styles.tileWrapper,
            paired && styles.half,
            paired && (right ? styles.right : styles.left),
            lifted && [styles.lifted, { transform: [...position.getTranslateTransform(), { scale: 0.97 }] }],
          ]}
        >
          <View style={mini(id) && styles.tile}>
            {mini(id) && <WidgetArt id={id} />}
            <WidgetBoundary id={id}>{slots[widgetRegistry[id].slot]}</WidgetBoundary>
            {lifted && <View pointerEvents="none" style={styles.outline} />}
          </View>
          {target && (
            <View
              pointerEvents="none"
              style={[
                styles.indicator,
                paired
                  ? [styles.vertical, after ? { right: 0 } : { left: 0 }]
                  : [styles.horizontal, after ? { bottom: -7 } : { top: -7 }],
              ]}
            />
          )}
        </Animated.View>
      </GestureDetector>
    );
  };
  if (!rows.length)
    return (
      <Text style={styles.retry}>
        {order.length
          ? 'Aucun contenu disponible pour le moment.'
          : 'Aucun widget actif. Touche la roue dentée pour personnaliser ton accueil.'}
      </Text>
    );
  return (
    <View
      style={styles.grid}
      onLayout={({ nativeEvent: { layout } }) => {
        gridTop.current = layout.y;
        const activity = boxes.current.activity;
        if (activity && visible.includes('activity')) onActivityBounds(layout.y + activity.y, activity.height);
      }}
    >
      {rows.flatMap((row) => row.map((id, index) => render(id, row.length === 2, index === 1)))}
    </View>
  );
}
const styles = StyleSheet.create({
  retry: { padding: spacing.md, backgroundColor: colors.brand.page, color: colors.brand.text },
  label: { ...typography.label, color: colors.brand.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md },
  cell: { width: '100%', zIndex: 0 },
  tileWrapper: { minHeight: 138, paddingHorizontal: spacing.l },
  half: { width: '50%' },
  left: { paddingRight: spacing.sm / 2 },
  right: { paddingLeft: spacing.sm / 2 },
  lifted: {
    zIndex: 6,
    opacity: 0.85,
    elevation: 8,
    shadowColor: colors.brand.ink,
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  outline: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 20,
    borderColor: colors.brand.secondary,
    borderWidth: 2,
  },
  indicator: { position: 'absolute', backgroundColor: colors.brand.secondary, borderRadius: 4 },
  vertical: { top: 4, bottom: 4, width: 4 },
  horizontal: { left: spacing.l, right: spacing.l, height: 4 },
  tile: {
    flex: 1,
    minHeight: 138,
    backgroundColor: colors.brand.surface,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'stretch',
    overflow: 'hidden',
  },
});

export const dashboardTileStyle = styles.tile;
