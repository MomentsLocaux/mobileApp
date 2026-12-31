import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  View,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  Modal,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  GestureHandlerRootView,
  FlatList as PagingList,
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image as ImageIcon } from 'lucide-react-native';
import { CloseIcon } from '@/components/ui/ActionIcons';
import { colors, spacing, borderRadius, typography } from '@/constants/theme';
import { Motion } from '@/constants/motion';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { EventCoverImage } from './EventCoverImage';
import { EventCoverOrPlaceholder } from './EventCoverOrPlaceholder';

export type MediaImage = {
  id: string;
  uri: string;
  authorId?: string;
  isUserGenerated?: boolean;
};

const HERO_HEIGHT = 300;
const VIEWER_CHROME = 44;

export type PlaceMediaGalleryHandle = {
  openHero: () => void;
  open: (tab: 'organizer' | 'community', index?: number) => void;
};

type Props = {
  title?: string;
  images: MediaImage[];
  communityImages?: MediaImage[];
  category?: string | null;
  onAddPhoto?: () => void;
  onPrimaryImageReady?: () => void;
  children?: React.ReactNode;
  heroHeight?: number;
};

const normalizeImageUrl = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower === 'null' || lower === 'undefined' || lower === 'none') return null;
  return trimmed;
};

export const PlaceMediaGallery = forwardRef<PlaceMediaGalleryHandle, Props>(function PlaceMediaGallery(
  {
    title,
    images,
    communityImages = [],
    category,
    onAddPhoto,
    onPrimaryImageReady,
    children,
    heroHeight = HERO_HEIGHT,
  },
  ref,
) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const [viewerVisible, setViewerVisible] = useState(false);
  const [viewerTab, setViewerTab] = useState<'organizer' | 'community'>('organizer');
  const [viewerIndex, setViewerIndex] = useState(0);
  const [stageSize, setStageSize] = useState({ width: windowWidth, height: HERO_HEIGHT + 220 });
  const [failedUris, setFailedUris] = useState<string[]>([]);
  const imageKey = images.map((img) => img.uri).join('|');
  const listRef = useRef<FlatList<MediaImage>>(null);
  const dragY = useSharedValue(0);
  const reduceMotion = useReduceMotion();
  const reduceMotionSv = useSharedValue(0);

  const organizerData = useMemo(
    () =>
      images
        .map((img) => {
          const uri = normalizeImageUrl(img?.uri);
          return uri ? { ...img, uri } : null;
        })
        .filter((img): img is MediaImage => !!img && !failedUris.includes(img.uri)),
    [failedUris, images],
  );
  const markFailed = useCallback((uri: string) => {
    setFailedUris((current) => (current.includes(uri) ? current : [...current, uri]));
  }, []);
  useEffect(() => {
    setFailedUris([]);
  }, [imageKey]);
  const communityData = useMemo(
    () =>
      communityImages
        .map((img) => {
          const uri = normalizeImageUrl(img?.uri);
          return uri ? { ...img, uri } : null;
        })
        .filter((img): img is MediaImage => !!img),
    [communityImages],
  );
  const showAdd = typeof onAddPhoto === 'function';
  const currentViewerData = viewerTab === 'organizer' ? organizerData : communityData;
  const lastIndex = Math.max(0, currentViewerData.length - 1);
  const activeIndex = Math.min(lastIndex, Math.max(0, viewerIndex));
  const activePhoto = currentViewerData[activeIndex];
  const stageWidth = stageSize.width || windowWidth;

  const openViewer = (tab: 'organizer' | 'community', index = 0) => {
    const targetData = tab === 'organizer' ? organizerData : communityData;
    if (!targetData.length) return;
    dragY.value = 0;
    setViewerTab(tab);
    setViewerIndex(Math.max(0, Math.min(index, targetData.length - 1)));
    setViewerVisible(true);
  };

  useImperativeHandle(ref, () => ({
    openHero: () => openViewer('organizer', 0),
    open: (tab, index = 0) => openViewer(tab, index),
  }));

  const selectViewerTab = (tab: 'organizer' | 'community') => {
    if (tab === viewerTab) return;
    setViewerTab(tab);
    setViewerIndex(0);
  };

  const closeViewer = useCallback(() => {
    setViewerVisible(false);
  }, []);

  useEffect(() => {
    reduceMotionSv.value = reduceMotion ? 1 : 0;
  }, [reduceMotion, reduceMotionSv]);

  const dismissGesture = useMemo(() => {
    const native = Gesture.Native();
    const pan = Gesture.Pan()
      .simultaneousWithExternalGesture(native)
      .activeOffsetY(12)
      .failOffsetX([-28, 28])
      .onUpdate((gesture) => {
        dragY.value = Math.max(0, gesture.translationY);
      })
      .onEnd((gesture) => {
        const shouldClose = gesture.translationY > 72 || gesture.velocityY > 900;
        if (!shouldClose) {
          dragY.value = withSpring(0, Motion.spring.sheet);
          return;
        }
        if (reduceMotionSv.value === 1) {
          dragY.value = 0;
          runOnJS(closeViewer)();
          return;
        }
        dragY.value = withTiming(640, { duration: 220 }, (finished) => {
          if (!finished) return;
          runOnJS(closeViewer)();
        });
      });
    return { native, pan };
  }, [closeViewer, dragY, reduceMotionSv]);

  const viewerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(dragY.value, [0, 220], [1, 0.72]),
    transform: [{ translateY: dragY.value }],
  }));

  const singleHero = organizerData.length === 1 ? organizerData[0] : null;

  useEffect(() => {
    if (organizerData.length === 0) onPrimaryImageReady?.();
  }, [onPrimaryImageReady, organizerData.length]);

  return (
    <>
      <View pointerEvents="none" style={{ height: heroHeight }}>
        <View style={[styles.heroWrapper, { height: heroHeight }]}>
          {singleHero ? (
            <Pressable onPress={() => openViewer('organizer', 0)}>
              <EventCoverOrPlaceholder
                uri={singleHero.uri}
                category={category}
                height={heroHeight}
                recyclingKey={singleHero.id}
                variant="detail"
                style={[styles.heroImage, { width: windowWidth, height: heroHeight }]}
                onLoadEnd={onPrimaryImageReady}
                onError={markFailed}
              />
            </Pressable>
          ) : organizerData.length > 1 ? (
            <FlatList
              ref={listRef}
              data={organizerData}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.id}
              getItemLayout={(_, index) => ({
                length: windowWidth,
                offset: windowWidth * index,
                index,
              })}
              initialNumToRender={1}
              renderItem={({ item, index }) => (
                <Pressable onPress={() => openViewer('organizer', index)}>
                  <EventCoverOrPlaceholder
                    uri={item.uri}
                    category={category}
                    height={heroHeight}
                    recyclingKey={item.id}
                    variant="detail"
                    style={[styles.heroImage, { width: windowWidth, height: heroHeight }]}
                    onLoadEnd={index === 0 ? onPrimaryImageReady : undefined}
                    onError={markFailed}
                  />
                </Pressable>
              )}
            />
          ) : (
            <EventCoverOrPlaceholder
              category={category}
              height={heroHeight}
              style={{ width: windowWidth, height: heroHeight }}
            />
          )}

          {showAdd && (
            <Pressable style={styles.addPhotoCta} onPress={onAddPhoto}>
              <Text style={styles.addPhotoText}>＋</Text>
            </Pressable>
          )}
          {children}
        </View>
      </View>

      <Modal
        visible={viewerVisible}
        transparent={false}
        animationType={reduceMotion ? 'none' : 'fade'}
        statusBarTranslucent
        onRequestClose={closeViewer}
      >
        <GestureHandlerRootView style={styles.viewerContainer}>
          <GestureDetector gesture={dismissGesture.pan}>
            <Animated.View style={[styles.viewerContainer, viewerStyle]}>
              <StatusBar barStyle="light-content" />
              {activePhoto && (
                <Image
                  key={activePhoto.uri}
                  accessible={false}
                  source={{ uri: activePhoto.uri }}
                  resizeMode="cover"
                  blurRadius={28}
                  style={StyleSheet.absoluteFill}
                />
              )}
              <LinearGradient
                pointerEvents="none"
                style={StyleSheet.absoluteFill}
                colors={[colors.brand.ink + 'FA', colors.brand.ink + '88', colors.brand.ink + 'FA']}
              />
              <View style={[styles.viewerHeader, { paddingTop: insets.top + spacing.sm }]}>
                <View style={styles.viewerCopy}>
                  <Text style={styles.viewerIndex} accessibilityLiveRegion="polite">
                    {activePhoto ? `Photo ${activeIndex + 1} sur ${currentViewerData.length}` : 'Galerie'}
                  </Text>
                  {!!title && (
                    <Text style={styles.viewerTitle} numberOfLines={2}>
                      {title}
                    </Text>
                  )}
                </View>
                <Pressable
                  style={styles.viewerClose}
                  onPress={closeViewer}
                  accessibilityRole="button"
                  accessibilityLabel="Fermer"
                >
                  <CloseIcon size={20} color={colors.brand.ink} />
                </Pressable>
              </View>
              <View
                style={styles.viewerStage}
                onLayout={(e) => {
                  const { width: nextWidth, height: nextHeight } = e.nativeEvent.layout;
                  if (nextWidth === stageSize.width && nextHeight === stageSize.height) return;
                  setStageSize({ width: nextWidth, height: nextHeight });
                }}
              >
                {currentViewerData.length > 0 ? (
                  <GestureDetector gesture={dismissGesture.native}>
                    <PagingList
                      key={viewerTab + stageWidth}
                      initialScrollIndex={activeIndex}
                      initialNumToRender={1}
                      windowSize={3}
                      data={currentViewerData}
                      horizontal
                      pagingEnabled
                      showsHorizontalScrollIndicator={false}
                      keyExtractor={(item) => `${viewerTab}-${item.id}`}
                      extraData={`${viewerTab}:${stageWidth}:${stageSize.height}`}
                      getItemLayout={(_, index) => ({
                        length: stageWidth,
                        offset: stageWidth * index,
                        index,
                      })}
                      onMomentumScrollEnd={(e) => {
                        const index = Math.round(e.nativeEvent.contentOffset.x / stageWidth);
                        setViewerIndex(index);
                      }}
                      renderItem={({ item, index }) => (
                        <View
                          accessible
                          accessibilityRole="image"
                          accessibilityLabel={`Photo ${index + 1} sur ${currentViewerData.length}`}
                          style={{ width: stageWidth, height: stageSize.height }}
                        >
                          <EventCoverImage
                            uri={item.uri}
                            recyclingKey={`viewer-${item.id}`}
                            contentFit="contain"
                            style={{ width: stageWidth, height: stageSize.height }}
                          />
                        </View>
                      )}
                    />
                  </GestureDetector>
                ) : (
                  <View style={styles.viewerEmpty}>
                    <ImageIcon size={34} color={colors.brand.surface} />
                    <Text style={styles.viewerEmptyText}>
                      {viewerTab === 'community'
                        ? 'La communauté n’a pas encore partagé de photo.'
                        : 'Aucune photo de l’organisateur.'}
                    </Text>
                  </View>
                )}
              </View>

              <View style={[styles.viewerFooter, { paddingBottom: insets.bottom + spacing.md }]}>
                {currentViewerData.length > 1 && currentViewerData.length <= 10 && (
                  <View style={styles.steps} accessible={false}>
                    {currentViewerData.map((item, index) => (
                      <View key={item.id} style={[styles.dot, activeIndex === index && styles.activeDot]} />
                    ))}
                  </View>
                )}
                <View style={styles.viewerTabs}>
                  {(['organizer', 'community'] as const).map((tab) => {
                    const selected = tab === viewerTab;
                    const label = tab === 'organizer' ? 'Organisateur' : 'Communauté';
                    const count = tab === 'organizer' ? organizerData.length : communityData.length;
                    return (
                      <Pressable
                        key={tab}
                        style={[styles.viewerTab, selected && styles.viewerTabActive]}
                        onPress={() => selectViewerTab(tab)}
                        accessibilityRole="tab"
                        accessibilityLabel={`${label}, ${count} photo${count > 1 ? 's' : ''}`}
                        accessibilityState={{ selected }}
                      >
                        <Text style={[styles.viewerTabText, selected && styles.viewerTabTextActive]}>
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </Animated.View>
          </GestureDetector>
        </GestureHandlerRootView>
      </Modal>
    </>
  );
});

PlaceMediaGallery.displayName = 'PlaceMediaGallery';

const styles = StyleSheet.create({
  heroWrapper: {
    position: 'relative',
    width: '100%',
    height: HERO_HEIGHT,
    backgroundColor: colors.brand.ink,
    overflow: 'hidden',
  },
  heroImage: {
    height: HERO_HEIGHT,
  },
  addPhotoCta: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    backgroundColor: 'rgba(0,0,0,0.6)',
    width: 34,
    height: 34,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhotoText: {
    fontSize: 24,
    lineHeight: 24,
    color: '#FFF',
    fontWeight: '600',
  },
  viewerContainer: { flex: 1, backgroundColor: colors.brand.ink },
  viewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  viewerCopy: { flex: 1, gap: 3 },
  viewerIndex: {
    ...typography.caption,
    color: colors.brand.page,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  viewerTitle: { ...typography.h5, color: colors.brand.surface },
  viewerClose: {
    width: VIEWER_CHROME,
    height: VIEWER_CHROME,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.page,
  },
  viewerStage: { flex: 1 },
  viewerEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  viewerEmptyText: { ...typography.body, color: colors.brand.page, textAlign: 'center' },
  viewerFooter: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    gap: spacing.md,
    alignItems: 'center',
  },
  steps: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.brand.page + '88' },
  activeDot: { width: 20, backgroundColor: colors.brand.secondary },
  viewerTabs: {
    width: '100%',
    maxWidth: 380,
    flexDirection: 'row',
    borderRadius: 28,
    padding: 4,
    backgroundColor: colors.brand.ink,
    borderWidth: 1,
    borderColor: colors.brand.page + '44',
  },
  viewerTab: {
    flex: 1,
    minHeight: VIEWER_CHROME,
    padding: 4,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerTabActive: { backgroundColor: colors.brand.secondary },
  viewerTabText: { ...typography.label, color: colors.brand.surface, textAlign: 'center' },
  viewerTabTextActive: { color: colors.brand.onAccent },
});
