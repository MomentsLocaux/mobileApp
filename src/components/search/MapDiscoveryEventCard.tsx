import { useMomentPress } from './useMomentPress';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { EventWithCreator } from '@/types/database';
import type { EventCardStats } from '@/services/event-card-stats.service';
import { features } from '@/config/features';
import { colors, spacing, typography } from '@/constants/theme';
import { getCategoryColor, getCategoryLabel } from '@/constants/categories';
import { getCategoryLucideIcon, pickCategoryMetaSlug } from '@/constants/category-visuals';
import { useTaxonomyStore } from '@/store/taxonomyStore';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { EventPhotoActions, PHOTO_ACTIONS_INSET } from '@/components/events/EventPhotoActions';
import {
  getEventImageUrls, getEventLocationLabel, getEventPriceLabel,
  getEventSocialProofLabel, isMeaningfulPriceLabel,
} from '@/utils/event-card-display';
import { getEventCardDateStamp } from '@/utils/event-card-meta';
import { useAuth } from '@/hooks';

const compactCount = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 });

export type MapDiscoveryEventCardProps = {
  event: EventWithCreator;
  variant?: 'row' | 'spotlight' | 'feed';
  stats?: EventCardStats;
  liked: boolean;
  pending?: boolean;
  active?: boolean;
  distance?: string | null;
  badge?: string | null;
  /** Feed card inside a horizontal carousel: no extra space under the block. */
  carousel?: boolean;
  /** Floating pin card: inset photo and a full text block, like a map listing. */
  framed?: boolean;
  onOpen: (event: EventWithCreator) => void;
  onHighlight?: (event: EventWithCreator) => void;
  onToggleHeart: (event: EventWithCreator) => void;
  onShare: (event: EventWithCreator) => void;
};

/** The viewport list and its Spotlight share real media, social data and category accents. */
export const MapDiscoveryEventCard = React.memo(function MapDiscoveryEventCard({
  event, variant = 'row', stats, liked, pending = false, active = false, distance, badge, carousel = false, framed = false,
  onOpen, onHighlight, onToggleHeart, onShare,
}: MapDiscoveryEventCardProps) {
  const { profile } = useAuth();
  const { width, fontScale } = useWindowDimensions();
  const categories = useTaxonomyStore((state) => state.categoriesMap);
  const category = categories[event.category ?? ''] ? event.category : pickCategoryMetaSlug(event.category_meta) || event.category || '';
  const categoryColor = getCategoryColor(category || '');
  const CategoryIcon = getCategoryLucideIcon(categories[category || '']?.slug || category);
  const compact = width < 360;
  const rowSize = (compact ? 124 : 140) + Math.min(24, Math.max(0, fontScale - 1) * 40);
  const label = getCategoryLabel(event.category || '', event.category_meta);
  const cover = getEventImageUrls(event)[0];
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const spotlight = variant === 'spotlight';
  const feed = variant === 'feed';
  const count = stats?.likesCount ?? event.likes_count ?? 0;
  const likers = (features.socialPeers ? (stats?.likers ?? []).slice(0, 3) : []).map((person) =>
    profile?.id === person.id
      ? {
          ...person,
          display_name: profile.display_name || person.display_name,
          avatar_url: profile.avatar_url || person.avatar_url,
        }
      : person,
  );
  const extraLikes = count > 3 ? Math.max(0, count - likers.length) : 0;
  const socialLabel = getEventSocialProofLabel({
    likesCount: count, isLiked: liked,
    followedNames: features.socialPeers ? stats?.likers.filter((person) => person.is_followed).map((person) => person.display_name) : [],
  });
  const price = getEventPriceLabel(event);
  const stamp = getEventCardDateStamp(event);
  const location = [getEventLocationLabel(event), distance].filter(Boolean).join(' · ');
  const dateStamp = <View style={[styles.dateStamp, spotlight && styles.coverDate]} pointerEvents="none" accessible accessibilityLabel={stamp.label}>
    <Text style={styles.stampDate} maxFontSizeMultiplier={1.3}>{stamp.primary}</Text>
    {stamp.secondary ? <Text style={[styles.stampTime, spotlight && stamp.kind === 'time' && styles.spotlightTime]} numberOfLines={1} maxFontSizeMultiplier={1.3}>{stamp.secondary}</Text> : null}
  </View>;
  const { handlers, outline, hide } = useMomentPress(event, onOpen, feed ? (framed ? 14 : 16) : 0, categoryColor, onHighlight);
  const kicker = [label, location].filter(Boolean).join(' · ');
  if (feed) {
    return (
      <View testID={`map-event-feed-${event.id}`} style={[styles.listing, carousel && styles.listingCarousel, framed && styles.listingFramed]}>
        <View style={[styles.listingMedia, framed && styles.listingMediaFramed, { backgroundColor: `${categoryColor}18` }]}>
          <Pressable
            {...handlers}
            accessibilityHint={hide ? 'Appui long pour masquer ce moment.' : undefined}
            accessibilityRole="button"
            accessibilityLabel={`Voir ${event.title}`}
            style={styles.mediaFill}
          >
            {cover && failedCover !== cover ? (
              <EventCoverImage uri={cover} recyclingKey={`${event.id}:${cover}`} variant="list" style={styles.cover} onError={() => setFailedCover(cover)} />
            ) : <CategoryIcon size={36} color={categoryColor} />}
          </Pressable>
          <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, { borderWidth: active ? 2.5 : 1.5, borderColor: categoryColor, borderRadius: framed ? 14 : 16 }]} />
          {outline}
          <EventPhotoActions event={event} liked={liked} pending={pending} onShare={onShare} onToggleHeart={onToggleHeart} />
          {badge && !framed ? <View style={styles.listingBadge} pointerEvents="none"><Text style={styles.listingBadgeText} numberOfLines={1}>{badge}</Text></View> : null}
        </View>
        <Pressable {...handlers} onLongPress={hide && !framed ? handlers.onLongPress : undefined} accessibilityRole="button" accessibilityLabel={`Détails : ${event.title}`} accessibilityHint={stamp.label} style={[styles.listingCopy, framed && styles.listingCopyFramed]}>
          <View style={styles.listingTop}>
            <Text style={styles.listingKicker} numberOfLines={1} maxFontSizeMultiplier={1.3}>{kicker}</Text>
            {(likers.length > 0 || count > 0) ? (
              <View style={styles.listingFaces} accessible accessibilityLabel={framed ? count + ' j’aime' : socialLabel}>
                {likers.map((person, index) => (
                  <UserAvatar
                    key={person.id}
                    uri={person.avatar_url}
                    name={person.display_name}
                    size={22}
                    style={[styles.listingFace, index > 0 && styles.listingFaceOverlap]}
                  />
                ))}
                {framed || !likers.length ? (
                  <Text style={styles.likeCount} maxFontSizeMultiplier={1.2}>{compactCount.format(count)} j’aime</Text>
                ) : extraLikes > 0 ? (
                  <View style={[styles.listingMore, likers.length > 0 && styles.listingFaceOverlap]}>
                    <Text style={styles.listingMoreText} maxFontSizeMultiplier={1.2}>+{compactCount.format(extraLikes)}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
          <Text style={styles.listingTitle} numberOfLines={2} maxFontSizeMultiplier={1.3}>{event.title}</Text>
          <Text style={styles.listingDetail} numberOfLines={1} maxFontSizeMultiplier={1.3}>{stamp.label}</Text>
          {isMeaningfulPriceLabel(price) && !(framed && price === 'Gratuit') ? <Text style={styles.listingPrice} numberOfLines={1} maxFontSizeMultiplier={1.3}>{price}</Text> : null}
          {framed && badge ? <View style={styles.listingChip}><Text style={styles.listingChipText} numberOfLines={1}>{badge}</Text></View> : null}
        </Pressable>
      </View>
    );
  }
  const media = (
    <View style={[spotlight ? styles.spotlightMedia : [styles.rowMedia, { width: rowSize, height: rowSize }], { backgroundColor: `${categoryColor}18` }]}>
      <Pressable
        {...handlers}
        accessibilityHint={hide ? 'Appui long pour masquer ce moment.' : undefined}
        accessibilityRole="button"
        accessibilityLabel={`Voir ${event.title}`}
        style={styles.mediaFill}
      >
        {cover && failedCover !== cover ? (
          <EventCoverImage uri={cover} recyclingKey={`${event.id}:${cover}`} variant="list" style={styles.cover} onError={() => setFailedCover(cover)} />
        ) : <CategoryIcon size={36} color={categoryColor} />}
        {spotlight ? dateStamp : null}
        {spotlight && isMeaningfulPriceLabel(price) ? (
          <View style={styles.coverPrice}><Text style={styles.price}>{price}</Text></View>
        ) : null}
      </Pressable>
      <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, { borderWidth: 1.5, borderColor: categoryColor }]} />
      {outline}
      <EventPhotoActions event={event} liked={liked} pending={pending} onShare={onShare} onToggleHeart={onToggleHeart} />
    </View>
  );
  return (
    <View testID={`map-event-${variant}-${event.id}`} style={[styles.card, spotlight ? styles.spotlight : styles.row, active && { borderColor: categoryColor }]}>
      {media}
      <View testID="event-card-body" style={[styles.body, spotlight ? styles.spotlightBody : { height: rowSize }]}>
        <View style={styles.heading}>
          <Pressable {...handlers} onLongPress={hide && !framed ? handlers.onLongPress : undefined} accessibilityRole="button" accessibilityLabel={`Détails : ${event.title}`} accessibilityHint={stamp.label} style={styles.titleTarget}>
            <Text style={styles.location} numberOfLines={1} maxFontSizeMultiplier={1.3}>{location}</Text>
            <Text style={styles.title} numberOfLines={2} maxFontSizeMultiplier={1.3}>{event.title}</Text>
          </Pressable>
          {!spotlight ? dateStamp : null}
        </View>
        <View testID="event-card-social" style={styles.social}>
          <View style={styles.socialPeople} accessible accessibilityLabel={socialLabel}>
            {likers.length ? <View style={styles.avatars} accessible={false}>
              {likers.map((person, index) => <UserAvatar key={person.id} uri={person.avatar_url} name={person.display_name} size={22} style={{ marginLeft: index ? -6 : 0 }} />)}
            </View> : <Text style={styles.socialText} numberOfLines={1} maxFontSizeMultiplier={1.3}>{socialLabel}</Text>}
          </View>
          {!spotlight && isMeaningfulPriceLabel(price) ? <Text style={styles.price} numberOfLines={1} maxFontSizeMultiplier={1.3}>{price}</Text> : null}
        </View>
        <View testID="event-card-actions" style={styles.actions}>
          <View style={styles.category} accessible accessibilityRole="image" accessibilityLabel={label || 'Catégorie de l’événement'}>
            <CategoryIcon size={28} color={categoryColor} />
          </View>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'transparent',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.brand.line,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  spotlight: { width: 235 },
  mediaFill: { ...StyleSheet.absoluteFillObject, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  rowMedia: { flexShrink: 0, position: 'relative', overflow: 'hidden' },
  spotlightMedia: { width: '100%', aspectRatio: 1, flexShrink: 0, position: 'relative', overflow: 'hidden' },
  cover: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  coverPrice: { position: 'absolute', bottom: 8, right: 8, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 5, backgroundColor: colors.brand.page },
  body: { flex: 1, minWidth: 0, justifyContent: 'space-between' },
  spotlightBody: { flex: 0, paddingHorizontal: 10, paddingTop: 9, paddingBottom: 10, gap: 6 },
  heading: { flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
  location: { ...typography.caption, fontSize: 10, lineHeight: 14, color: colors.brand.textSecondary },
  titleTarget: { minHeight: 48, flex: 1, minWidth: 0 },
  title: { ...typography.bodySmall, fontSize: 12, lineHeight: 16, fontWeight: '700', color: colors.brand.text },
  dateStamp: { flexDirection: 'column', flexShrink: 0, maxWidth: 92, paddingHorizontal: 5, paddingVertical: 5, borderRadius: 9, backgroundColor: colors.brand.page, alignItems: 'center' },
  coverDate: { position: 'absolute', top: 8, left: 8, padding: 7, borderRadius: 10, backgroundColor: colors.brand.page },
  stampDate: { ...typography.caption, fontSize: 9, lineHeight: 12, color: colors.brand.text },
  stampTime: { ...typography.caption, fontSize: 12, lineHeight: 16, fontWeight: '700', color: colors.brand.text },
  spotlightTime: { fontSize: 14, lineHeight: 18 },
  social: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4, minHeight: 22 },
  socialPeople: { flexShrink: 1, minWidth: 0 },
  avatars: { flexDirection: 'row' },
  socialText: { ...typography.caption, fontSize: 10, lineHeight: 14, color: colors.brand.textSecondary },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34 },
  category: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  price: { ...typography.caption, fontSize: 10, fontWeight: '700', color: colors.brand.text },
  listing: { marginBottom: spacing.xl, gap: 10 },
  listingCarousel: { marginBottom: 0 },
  listingFramed: { marginBottom: 0, gap: 12, padding: 10, paddingBottom: 14 },
  listingMedia: { width: '100%', aspectRatio: 1.4, borderRadius: 16, overflow: 'hidden', position: 'relative', borderWidth: 0, borderColor: 'transparent' },
  listingMediaFramed: { aspectRatio: 1.85, borderRadius: 14 },
  listingBadge: { position: 'absolute', left: 10, top: 12, right: PHOTO_ACTIONS_INSET, alignItems: 'flex-start' },
  listingBadgeText: { overflow: 'hidden', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: colors.brand.page, ...typography.caption, color: colors.brand.text, fontWeight: '700' },
  listingCopy: { gap: 2 },
  listingCopyFramed: { gap: 3, paddingHorizontal: 4 },
  listingChip: {
    alignSelf: 'flex-start',
    marginTop: 6,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: colors.brand.surfaceMuted,
  },
  listingChipText: { ...typography.caption, color: colors.brand.text, fontWeight: '600' },
  listingTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  listingKicker: { ...typography.bodySmall, flex: 1, color: colors.brand.text, fontWeight: '600' },
  likeCount: { ...typography.caption, color: colors.brand.textSecondary, marginLeft: 4 },
  listingFaces: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  listingFace: { borderWidth: 1.5, borderColor: colors.brand.page, borderRadius: 11 },
  listingFaceOverlap: { marginLeft: -8 },
  listingMore: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.surfaceMuted,
    borderWidth: 1.5,
    borderColor: colors.brand.page,
  },
  listingMoreText: { ...typography.caption, fontSize: 10, lineHeight: 12, fontWeight: '700', color: colors.brand.text },
  listingTitle: { ...typography.h5, color: colors.brand.text, fontWeight: '700' },
  listingDetail: { ...typography.bodySmall, color: colors.brand.textSecondary },
  listingPrice: { ...typography.body, color: colors.brand.text, fontWeight: '700', marginTop: 2 },
});
