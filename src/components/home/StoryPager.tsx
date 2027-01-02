import { FirstHeart } from '@/components/lumia/FirstHeart';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated, FlatList, Keyboard, KeyboardAvoidingView, Modal, Platform,
  Pressable, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Reanimated, {
  cancelAnimation, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { Motion } from '@/constants/motion';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { CloseIcon } from '@/components/ui/ActionIcons';
import { colors, typography } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/useReduceMotion';

const white = colors.brand.surface;
const accent = colors.brand.secondary;

type Props<T> = {
  title: string;
  items: T[];
  keyFor: (item: T) => string;
  index: number;
  onIndex: (index: number) => void;
  onClose: () => void;
  onBack?: () => void;
  locked?: boolean;
  busy?: boolean;
  renderMedia: (item: T, step: (delta: number) => void) => React.ReactNode;
  onMoving?: (moving: boolean) => void;
  endPage?: boolean;
  pageRevision?: number;
  renderCaption: (item: T) => React.ReactNode;
  children: React.ReactNode;
  overlay?: React.ReactNode;
};

export function StoryPager<T>({
  title, items, keyFor, index, onIndex, onClose, onBack = onClose,
  locked, busy, renderMedia, renderCaption, children, overlay, onMoving, endPage, pageRevision = 0,
}: Props<T>) {
  const change = useRef(onIndex);
  change.current = onIndex;
  const [moving, setMoving] = useState(false);
  useEffect(() => onMoving?.(moving), [moving, onMoving]);
  const [height, setHeight] = useState(0);
  const focused = useIsFocused();
  const safe = useSafeAreaInsets();
  const reduced = useReduceMotion();
  const { width, height: screenHeight } = useWindowDimensions();
  const dragY = useSharedValue(0);
  const closing = useSharedValue(false);
  const viewerStyle = useAnimatedStyle(() => ({ transform: [{ translateY: dragY.value }] }));
  const pager = useMemo(() => Gesture.Native(), []);
  const canDismiss = !locked && !busy && !moving;
  // Give the vertical gesture first refusal over the pager. Each mounted page
  // needs its own recognizer, while the translation belongs to the whole viewer.
  const createDismiss = () => Gesture.Pan()
    .enabled(canDismiss)
    .maxPointers(1)
    .activeOffsetY(10)
    .failOffsetY(-10)
    .failOffsetX([-14, 14])
    .blocksExternalGesture(pager)
    .onStart(() => {
      if (!closing.value) cancelAnimation(dragY);
    })
    .onUpdate(({ translationY }) => {
      if (!reduced && !closing.value) dragY.value = Math.max(0, translationY);
    })
    .onEnd(({ translationY, velocityY }, success) => {
      if (!success || closing.value) return;
      const farEnough = translationY >= Math.min(110, screenHeight * 0.14);
      const flick = translationY >= 36 && velocityY >= 750;
      if (!farEnough && !flick) return;
      closing.value = true;
      if (reduced) {
        runOnJS(onClose)();
        return;
      }
      dragY.value = withTiming(screenHeight, { duration: 180 }, finished => {
        if (finished) runOnJS(onClose)();
      });
    })
    .onFinalize(() => {
      if (!closing.value && dragY.value > 0) dragY.value = withSpring(0, Motion.spring.inertial);
    });
  const keys = useMemo(() => items.map(keyFor), [items, keyFor]);
  const list = useRef<FlatList<string>>(null);
  const offset = useRef(new Animated.Value(index * width)).current;
  const previousList = useRef({ width, pageRevision });
  React.useLayoutEffect(() => {
    if (previousList.current.width === width && previousList.current.pageRevision === pageRevision) return;
    previousList.current = { width, pageRevision };
    offset.setValue(index * width);
    setMoving(false);
  }, [offset, index, width, pageRevision]);
  // Some drags settle without a momentum-end event. Bind actions to the visible page.
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 95 }).current;
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: { index: number | null }[] }) => {
    const visible = viewableItems[0]?.index;
    setMoving(visible == null);
    if (visible != null) change.current(visible);
  }).current;
  useEffect(() => {
    if (!focused) onClose();
  }, [focused, onClose]);

  const trackStart = Math.max(0, Math.min(index - 7, items.length - 15));
  const go = (next: number) => {
    if (moving || next < 0 || next >= items.length) return;
    Keyboard.dismiss();
    list.current?.scrollToIndex({ index: next, animated: !reduced });
    setMoving(true);
  };
  return (
    <Modal visible transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={onBack}>
      <GestureHandlerRootView style={styles.root}>
        <Reanimated.View style={[styles.root, viewerStyle]}>
          <KeyboardAvoidingView enabled={!locked} pointerEvents={locked ? 'none' : 'auto'} accessibilityElementsHidden={!!locked} importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'} behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[styles.screen, { paddingTop: safe.top, paddingBottom: safe.bottom }]} onAccessibilityEscape={onBack}>
            <GestureDetector gesture={createDismiss()}>
              <View collapsable={false}>
                <View style={styles.track}>
                  {items.slice(trackStart, trackStart + 15).map((item, slot) => <View key={keyFor(item)} style={[styles.segment, slot + trackStart <= index && styles.seen, slot + trackStart === index && styles.current]} />)}
                </View>
                <View style={styles.header}>
                  <Text accessibilityRole="header" style={styles.heading} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
                  {items.length > 1 && <>
                    <Pressable style={styles.icon} accessibilityRole="button" accessibilityLabel="Publication précédente"
                      disabled={!index} onPress={() => go(index - 1)}><ChevronLeft size={21} color={index ? white : colors.brand.textSecondary} /></Pressable>
                    <Text style={styles.text}>{endPage && index === items.length - 1 ? 'Fin' : (index + 1) + ' / ' + (items.length - (endPage ? 1 : 0))}</Text>
                    <Pressable style={styles.icon} accessibilityRole="button" accessibilityLabel="Publication suivante"
                      disabled={index === items.length - 1} onPress={() => go(index + 1)}><ChevronRight size={21} color={index < items.length - 1 ? white : colors.brand.textSecondary} /></Pressable>
                  </>}
                  <Pressable style={styles.icon} accessibilityRole="button" accessibilityLabel={`Fermer les ${title.toLowerCase()}`} onPress={onClose}><CloseIcon color={white} size={25} /></Pressable>
                </View>
              </View>
            </GestureDetector>
            <View style={styles.viewport} onLayout={e => setHeight(e.nativeEvent.layout.height)}>
              <GestureDetector gesture={pager} touchAction="pan-x">
                <Animated.FlatList directionalLockEnabled
                  ref={list} key={width + ":" + pageRevision} horizontal pagingEnabled data={keys} initialScrollIndex={index}
                  initialNumToRender={2} windowSize={3} maxToRenderPerBatch={2} removeClippedSubviews={false}
                  showsHorizontalScrollIndicator={false} keyExtractor={key => key} scrollEnabled={!locked}
                  getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
                  keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled"
                  onScrollBeginDrag={Keyboard.dismiss}
                  viewabilityConfig={viewabilityConfig}
                  onViewableItemsChanged={onViewableItemsChanged}
                  onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: offset } } }], { useNativeDriver: true })}
                  scrollEventThrottle={16}
                  renderItem={({ index: i }) => {
                    const item = items[i];
                    const inputRange = [(i - 1) * width, i * width, (i + 1) * width];
                    const rotateY = offset.interpolate({ inputRange, outputRange: ['58deg', '0deg', '-58deg'], extrapolate: 'clamp' });
                    const translateX = offset.interpolate({ inputRange, outputRange: [-width / 2, 0, width / 2], extrapolate: 'clamp' });
                    return (
                      <Animated.View style={[styles.page, { width, height: height || undefined }, !reduced && { transform: [
                        { perspective: width * 2.5 }, { translateX }, { rotateY }, { translateX: Animated.multiply(translateX, -1) },
                      ] }]}>
                        <GestureDetector gesture={createDismiss()} touchAction="pan-x">
                          <View collapsable={false} style={StyleSheet.absoluteFill}>
                            {renderMedia(item, delta => go(i + delta))}
                          </View>
                        </GestureDetector>
                        {renderCaption(item)}
                      </Animated.View>
                    );
                  }}
                />
              </GestureDetector>
            </View>
            <View pointerEvents={moving || locked ? 'none' : 'auto'}>{children}</View>
          </KeyboardAvoidingView>
          {overlay}
        </Reanimated.View>
        <FirstHeart closeStory={onClose} />
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.brand.ink },
  track: { flexDirection: 'row', gap: 4, paddingHorizontal: 14, paddingTop: 8 },
  segment: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.28)' },
  seen: { backgroundColor: white },
  current: { backgroundColor: accent },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 6, minHeight: 52 },
  heading: { ...typography.h6, color: white, flex: 1 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  viewport: { flex: 1, overflow: 'hidden' },
  page: { justifyContent: 'flex-end', overflow: 'hidden', borderRadius: 22 },
  text: { ...typography.bodySmall, color: white, flexShrink: 1 },
});
