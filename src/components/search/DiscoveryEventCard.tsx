import { HideSwipe } from './HideMoment';
import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { EventHeartButton } from '@/components/events/EventHeartButton';
import { EventShareButton } from '@/components/events/EventShareButton';
import { DateIcon, LocationIcon } from '@/components/ui/ActionIcons';
import { getCategoryColor, getCategoryLabel } from '@/constants/categories';
import { getCategoryLucideIcon, pickCategoryMetaSlug } from '@/constants/category-visuals';
import { colors, spacing, typography } from '@/constants/theme';
import {
  CarouselPressLock,
  useHorizontalCarouselPressLock,
  usePressUnlessMoved,
} from '@/hooks/usePressUnlessMoved';
import { useTaxonomyStore } from '@/store/taxonomyStore';
import type { EventWithCreator } from '@/types/database';
import {
  getEventImageUrls,
  getEventLocationLabel,
  getEventPriceLabel,
  isMeaningfulPriceLabel,
} from '@/utils/event-card-display';
import { formatEventCardRangeLine } from '@/utils/event-card-meta';
import { useMomentPress } from './useMomentPress';

export type DiscoveryEventCardProps = {
  event: EventWithCreator;
  distance: string | null;
  liked: boolean;
  onOpen: (event: EventWithCreator) => void;
  onShare: (event: EventWithCreator) => void;
  onToggleHeart: (event: EventWithCreator) => void;
};

function Photo({
  uri,
  width,
  fallback,
  color,
  event,
  onOpen,
  position,
}: {
  uri?: string;
  width?: number;
  fallback: React.ReactNode;
  color: string;
  event: EventWithCreator;
  onOpen: DiscoveryEventCardProps['onOpen'];
  position: string;
}) {
  const [failed, setFailed] = useState(false);
  const { handlers, outline, hide } = useMomentPress(event, onOpen, 22, color);
  return (
    <Pressable
      {...handlers}
      accessibilityRole="button"
      accessibilityLabel={event.title + position}
      accessibilityHint={hide ? 'Appui long pour masquer ce moment.' : undefined}
      style={[styles.photo, { width: width ?? '100%' }]}
    >
      {uri && !failed ? (
        <EventCoverImage
          uri={uri}
          variant="list"
          recyclingKey={event.id + uri}
          style={StyleSheet.absoluteFill}
          onError={() => setFailed(true)}
        />
      ) : (
        fallback
      )}
      {outline}
    </Pressable>
  );
}

function Gallery({ images, photo }: { images: string[]; photo: React.ComponentProps<typeof Photo> }) {
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const lock = useHorizontalCarouselPressLock();
  return (
    <View style={StyleSheet.absoluteFill} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <CarouselPressLock lockedRef={lock.lockedRef}>
        {width > 0 && (
          <FlatList
            key={width}
            horizontal
            pagingEnabled
            directionalLockEnabled
            showsHorizontalScrollIndicator={false}
            data={images}
            initialNumToRender={1}
            initialScrollIndex={page}
            windowSize={3}
            keyExtractor={(uri) => uri}
            getItemLayout={(_, index) => ({ index, length: width, offset: width * index })}
            {...lock.handlers}
            onScroll={(e) => {
              const index = Math.round(e.nativeEvent.contentOffset.x / width);
              setPage(Math.max(0, Math.min(images.length - 1, index)));
            }}
            scrollEventThrottle={64}
            renderItem={({ item, index }) => (
              <Photo
                {...photo}
                width={width}
                uri={item}
                position={`, photo ${index + 1} sur ${images.length}`}
              />
            )}
          />
        )}
      </CarouselPressLock>
      <View pointerEvents="none" style={styles.dots}>
        {images.map((uri, index) => (
          <View key={uri} style={[styles.dot, index === page && styles.selected]} />
        ))}
      </View>
    </View>
  );
}

type AgendaCardProps = Pick<DiscoveryEventCardProps, 'event' | 'onOpen'> & {
  agendaStatus: string;
  action?: React.ReactNode;
};

/** Shared photography and metadata for Recherche and Mes moments. */
export const DiscoveryEventCard = React.memo(function DiscoveryEventCard(
  props: DiscoveryEventCardProps | AgendaCardProps,
) {
  const { event, onOpen } = props;
  const distance = 'distance' in props ? props.distance : null;
  const categories = useTaxonomyStore((state) => state.categoriesMap);
  const category =
    categories[event.category ?? '']?.slug ||
    pickCategoryMetaSlug(event.category_meta) ||
    event.category ||
    '';
  const label = getCategoryLabel(event.category || '', event.category_meta);
  const Icon = getCategoryLucideIcon(category);
  const color = getCategoryColor(event.category && categories[event.category] ? event.category : category);
  const images = getEventImageUrls(event);
  const price = getEventPriceLabel(event);
  const location = [getEventLocationLabel(event), distance].filter(Boolean).join(' · ');
  const date = formatEventCardRangeLine(event);
  const press = usePressUnlessMoved(() => onOpen(event));
  const photo = { event, onOpen, color, position: '', fallback: <Icon size={56} color={color} /> };
  return (
    <HideSwipe event={event} enabled={images.length <= 1}>
      <View testID={`discovery-event-${event.id}`} style={styles.card}>
        <View style={[styles.media, { backgroundColor: color + '18' }]}>
          {images.length > 1 ? (
            <Gallery key={images.join('|')} images={images} photo={photo} />
          ) : (
            <Photo {...photo} key={images[0]} uri={images[0]} />
          )}
          <LinearGradient
            pointerEvents="none"
            colors={[colors.brand.ink + '55', 'transparent']}
            style={styles.shade}
          />
          {!!label && (
            <View pointerEvents="none" style={styles.category}>
              <Icon color={color} size={16} />
              <Text style={styles.categoryText} numberOfLines={1}>
                {label}
              </Text>
            </View>
          )}
          {'liked' in props && (
            <EventHeartButton
              appearance="overlay"
              active={props.liked}
              style={styles.heart}
              onPress={() => props.onToggleHeart(event)}
              accessibilityLabel={`${props.liked ? 'Ne plus aimer' : 'Aimer'} ${event.title}`}
            />
          )}
        </View>
        <HideSwipe event={event} enabled={images.length > 1}>
          <View style={styles.details}>
            <Pressable {...press} accessibilityRole="button" style={styles.copy}>
              {'agendaStatus' in props && <Text style={styles.statusText}>{props.agendaStatus}</Text>}
              <Text style={styles.title} numberOfLines={2}>
                {event.title}
              </Text>
              <View style={styles.meta}>
                <DateIcon size={16} color={colors.brand.forest} />
                <Text style={styles.date}>{date}</Text>
              </View>
              <View style={styles.meta}>
                <LocationIcon size={16} color={colors.brand.textSecondary} />
                <Text style={styles.location}>{location}</Text>
              </View>
              {isMeaningfulPriceLabel(price) && <Text style={styles.price}>{price}</Text>}
            </Pressable>
            {'agendaStatus' in props ? (
              props.action
            ) : (
              <EventShareButton
                compact
                onPress={() => props.onShare(event)}
                accessibilityLabel={`Partager ${event.title}`}
              />
            )}
          </View>
        </HideSwipe>
      </View>
    </HideSwipe>
  );
});

const styles = StyleSheet.create({
  card: { gap: 10 },
  media: { width: '100%', aspectRatio: 1.45, borderRadius: 22, overflow: 'hidden' },
  photo: { height: '100%', alignItems: 'center', justifyContent: 'center' },
  shade: { position: 'absolute', top: 0, left: 0, right: 0, height: 72 },
  category: {
    position: 'absolute',
    top: 12,
    left: 12,
    maxWidth: '70%',
    borderRadius: 20,
    backgroundColor: colors.brand.page,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  categoryText: { ...typography.label, color: colors.brand.text, flexShrink: 1 },
  statusText: { ...typography.caption, color: colors.primary[800], fontWeight: '700' },
  heart: { position: 'absolute', right: 5, top: 5 },
  dots: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 12,
    paddingVertical: 6,
    paddingHorizontal: 9,
    backgroundColor: colors.brand.ink + '88',
    borderRadius: 12,
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
  },
  dot: { borderRadius: 4, width: 5, height: 5, backgroundColor: colors.brand.surface, opacity: 0.55 },
  selected: { opacity: 1, width: 8, height: 8 },
  details: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingHorizontal: 2 },
  copy: { flex: 1, gap: spacing.xs },
  title: { ...typography.h4, color: colors.brand.text, letterSpacing: -0.5 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  date: { ...typography.bodySmall, color: colors.brand.forest, flexShrink: 1 },
  location: { ...typography.bodySmall, color: colors.brand.textSecondary, flexShrink: 1 },
  price: { ...typography.h6, color: colors.brand.text, marginTop: 2 },
});
