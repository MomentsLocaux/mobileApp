import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Clock,
  Eye,
} from 'lucide-react-native';
import { DateIcon, LocationIcon } from '@/components/ui/ActionIcons';
import type { EventWithCreator } from '@/types/database';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';
import { getCategoryColor, getCategoryLabel, getCategoryTextColor } from '@/constants/categories';
import {
  EVENT_CARD_CTA,
  EVENT_CARD_MEDIA_HEIGHT,
  EVENT_CARD_RADIUS,
  MAP_PREVIEW_BODY_MIN_HEIGHT,
  type EventCardVariant,
} from '@/constants/event-card-variants';
import { UNRESOLVED_CATEGORY_LABEL } from '@/utils/category-label';
import {
  formatDistanceLabel,
  getEventAccessLabel,
  getEventContextTags,
  getEventDescriptionPreview,
  getEventEchoesLabel,
  getEventImageUrls,
  getEventLocationLabel,
  getEventSocialProofLabel,
  getEventTemporalState,
  getHumanizedDate,
  isMeaningfulAccessLabel,
  MIN_VIEWS_BADGE_THRESHOLD,
  formatResolvedEventTagLabel,
} from '@/utils/event-card-display';
import { features } from '@/config/features';
import { useAuth } from '@/hooks';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { useTaxonomyStore } from '@/store/taxonomyStore';
import {
  mergeLikerPreviews,
  type EventCardLikerPreview,
} from '@/services/event-card-stats.service';
import { EventCoverImage } from './EventCoverImage';
import { EventCoverPlaceholder } from './EventCoverPlaceholder';
import { EventHeartButton } from './EventHeartButton';
import { EventShareButton } from './EventShareButton';
import { EventImageCarousel } from './EventImageCarousel';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { prefetchEventMedia } from '@/utils/prefetch-event-media';
import { useEventPreviewStore } from '@/store/eventPreviewStore';

const CARD_SOCIAL_AVATAR_LIMIT = 3;

/** Tokens alignés DESIGN.md (§2 Couleurs, §4 Boutons/Cards). */
const CARD_THEME = {
  accent: colors.brand.secondary,
  accentSoft: 'rgba(124, 181, 24, 0.12)',
  accentBorder: 'rgba(124, 181, 24, 0.35)',
  text: colors.brand.text,
  textSecondary: colors.brand.textSecondary,
  surface: colors.brand.surface,
  primary: colors.brand.primary,
  success: colors.brand.success,
  error: colors.brand.error,
  onAccent: colors.brand.onAccent,
};

export interface EventCardProps {
  event: EventWithCreator;
  variant?: EventCardVariant;
  onPress: () => void;
  onPrimaryAction?: () => void;
  onSecondaryAction?: () => void;
  onHeartPress?: () => void;
  onShare?: () => void;
  onNavigate?: () => void;
  isFavorite?: boolean;
  isLiked?: boolean;
  isParticipating?: boolean;
  distanceKm?: number;
  distanceLabel?: string | null;
  viewsCount?: number;
  friendsGoingCount?: number;
  likesCount?: number;
  likers?: EventCardLikerPreview[];
  showCarousel?: boolean;
  style?: ViewStyle;
  noBottomMargin?: boolean;
  /** Overrides `EVENT_CARD_MEDIA_HEIGHT[variant]`. Lists and map overlay share 220. */
  mediaHeight?: number;
}

const EventCardComponent: React.FC<EventCardProps> = ({
  event,
  variant = 'discovery',
  onPress,
  onPrimaryAction,
  onSecondaryAction,
  onHeartPress,
  onShare,
  onNavigate,
  isFavorite = false,
  isLiked = false,
  isParticipating = false,
  distanceKm,
  distanceLabel,
  viewsCount = 0,
  likesCount,
  likers,
  showCarousel = true,
  style,
  noBottomMargin = false,
  mediaHeight: mediaHeightOverride,
}) => {
  const { profile } = useAuth();
  const { width } = useWindowDimensions();
  const compactShare = width < 360;
  useTaxonomy();
  const tagsMap = useTaxonomyStore((s) => s.tagsMap);
  const categoriesMap = useTaxonomyStore((s) => s.categoriesMap);
  const taxonomyLoaded = useTaxonomyStore((s) => s.loaded);
  const [isSwiping, setIsSwiping] = useState(false);

  const images = useMemo(() => getEventImageUrls(event), [event.cover_url, event.media]);
  const hasCarousel = showCarousel && images.length > 1;
  const mediaHeight = mediaHeightOverride ?? EVENT_CARD_MEDIA_HEIGHT[variant];
  const storeCategory = event.category ? categoriesMap[event.category] : undefined;
  const categoryLabel = getCategoryLabel(event.category || '', event.category_meta).toUpperCase();
  const showCategoryBadge =
    Boolean(categoryLabel) &&
    (taxonomyLoaded || Boolean(storeCategory?.label) || categoryLabel !== UNRESOLVED_CATEGORY_LABEL.toUpperCase());
  const categoryColor = getCategoryColor(event.category || '');
  const categoryTextColor = getCategoryTextColor(event.category || '');
  const visibleTags = getEventContextTags(event, tagsMap);
  const description = getEventDescriptionPreview(event.description, variant === 'compact' ? 0 : 140);
  const locationLabel = getEventLocationLabel(event);
  const distance = formatDistanceLabel(distanceKm, distanceLabel);
  const usesCleanBody = variant !== 'compact';
  const humanDate = getHumanizedDate(event, {
    includeTime: !usesCleanBody,
  });
  const accessLabel = getEventAccessLabel(event);
  const temporal = getEventTemporalState(event);
  const participating = isParticipating || Boolean(event.is_interested);
  const resolvedLikesCount =
    typeof likesCount === 'number' && Number.isFinite(likesCount)
      ? likesCount
      : event.likes_count || 0;
  const stackedLikers = useMemo(
    () =>
      mergeLikerPreviews(likers ?? [], {
        isLiked,
        self: profile?.id
          ? {
              id: profile.id,
              display_name: profile.display_name || 'Moi',
              avatar_url: profile.avatar_url || null,
              is_followed: false,
            }
          : null,
      }),
    [isLiked, likers, profile?.avatar_url, profile?.display_name, profile?.id],
  );
  const visibleLikers = stackedLikers.slice(0, CARD_SOCIAL_AVATAR_LIMIT);
  const followedNames = features.socialPeers
    ? stackedLikers.filter((row) => row.is_followed).map((row) => row.display_name)
    : [];
  const socialLabel = getEventSocialProofLabel({
    likesCount: resolvedLikesCount,
    isLiked,
    followedNames,
  });
  const echoesLabel = getEventEchoesLabel(event.comments_count);
  const showSocialAvatars = Boolean(features.socialPeers && socialLabel && visibleLikers.length > 0);
  const viewCount = Number.isFinite(viewsCount) ? Number(viewsCount) : 0;
  const viewsLabel = `${viewCount} vue${viewCount > 1 ? 's' : ''}`;
  const showAccessBadge = isMeaningfulAccessLabel(accessLabel);
  const showViewsBadge = viewCount >= MIN_VIEWS_BADGE_THRESHOLD;

  const showDescription = false;
  const showSchedulePanel = false;
  const showCleanDateRow = usesCleanBody;
  const showMetaBadges = temporal === 'cancelled';
  const showEngagement = variant !== 'compact' && Boolean(socialLabel || echoesLabel || onShare);
  const showFooter = false;
  const canNavigate = Boolean(onNavigate);
  const heartActive = isLiked || isFavorite;
  const showHeart = Boolean(onHeartPress);

  const primaryCta = useMemo(() => {
    if (variant === 'favorite') {
      if (temporal === 'past') return EVENT_CARD_CTA.favoritePast;
      if (temporal === 'cancelled') return EVENT_CARD_CTA.favoriteDetails;
      if (participating) return EVENT_CARD_CTA.favoriteParticipating;
      if (accessLabel === 'Complet') return EVENT_CARD_CTA.favoriteDetails;
      return EVENT_CARD_CTA.favoriteGoing;
    }
    if (variant === 'map-preview' || variant === 'compact') return EVENT_CARD_CTA.mapPreview;
    return EVENT_CARD_CTA.discovery;
  }, [accessLabel, participating, temporal, variant]);

  const primaryDisabled =
    variant === 'favorite' &&
    (temporal === 'cancelled' || accessLabel === 'Complet') &&
    !participating &&
    temporal !== 'past';

  const handlePrimaryPress = () => {
    if (primaryDisabled) return;
    if (variant === 'favorite') {
      if (participating) {
        onNavigate?.();
        return;
      }
      if (temporal !== 'past') {
        onPrimaryAction?.() ?? onNavigate?.();
        return;
      }
      onSecondaryAction?.() ?? onPress();
      return;
    }
    onPrimaryAction?.() ?? onPress();
  };

  const handleCardPressIn = () => {
    useEventPreviewStore.getState().prepareEventDetail(event);
    prefetchEventMedia(event, { priority: 'visible' });
  };

  const handleCardPress = () => {
    if (isSwiping) return;
    onPress();
  };

  const mediaSection = hasCarousel ? (
    <EventImageCarousel
      images={images}
      height={mediaHeight}
      borderRadius={0}
      onSwipeStart={() => setIsSwiping(true)}
      onSwipeEnd={() => setIsSwiping(false)}
    />
  ) : images[0] ? (
    <EventCoverImage
      uri={images[0]}
      recyclingKey={event.id}
      variant="list"
      style={[styles.mediaImage, { height: mediaHeight }]}
    />
  ) : (
    <EventCoverPlaceholder category={event.category} height={mediaHeight} />
  );

  const locationContent = (
    <>
      <LocationIcon size={13} color={CARD_THEME.accent} />
      <Text
        style={[styles.locationText, canNavigate && styles.locationTextTappable]}
        numberOfLines={1}
      >
        {locationLabel}
      </Text>
      {distance ? <Text style={styles.distanceInline}>{distance}</Text> : null}
    </>
  );

  return (
    <View style={[styles.card, variant === 'map-preview' && styles.cardFloating, noBottomMargin && styles.cardNoMargin, style]}>
      <Pressable onPress={handleCardPress} onPressIn={handleCardPressIn}>
        <View style={[styles.mediaWrap, { height: mediaHeight }]}>
          {mediaSection}
          <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, { borderWidth: 1.5, borderColor: categoryColor, borderRadius: EVENT_CARD_RADIUS, zIndex: 1 }]} />
          <LinearGradient
            pointerEvents="none"
            colors={['transparent', 'rgba(0,0,0,0.55)']}
            style={styles.mediaGradient}
          />

          <View style={styles.mediaTopRow} pointerEvents="box-none">
            <View style={styles.badgeCol}>
              {showCategoryBadge ? (
                <View style={[styles.categoryBadge, { backgroundColor: categoryColor }]}>
                  <Text style={[styles.categoryText, { color: categoryTextColor }]}>{categoryLabel}</Text>
                </View>
              ) : null}
              {visibleTags.map((tag) => (
                <View key={tag} style={styles.tagBadge}>
                  <Text style={styles.tagText}>{formatResolvedEventTagLabel(tag, tagsMap)}</Text>
                </View>
              ))}
            </View>

            {showHeart ? (
              <EventHeartButton
                appearance="overlay"
                active={heartActive}
                onPress={() => onHeartPress?.()}
                disabled={!onHeartPress}
              />
            ) : null}
          </View>
        </View>

        <View
          style={[
            styles.body,
            variant === 'compact' && styles.bodyCompact,
            usesCleanBody && styles.bodyMapPreview,
          ]}
        >
          <View style={styles.titleRow}>
            <View style={styles.mainCol}>
              <Text
                style={[
                  styles.title,
                  variant === 'compact' && styles.titleCompact,
                  usesCleanBody && styles.titleMapPreview,
                ]}
                numberOfLines={2}
              >
                {event.title}
              </Text>
              {showDescription ? (
                <Text style={styles.description} numberOfLines={2}>
                  {description}
                </Text>
              ) : null}

              {showCleanDateRow ? (
                <View style={styles.mapPreviewDateRow}>
                  <DateIcon size={14} color={CARD_THEME.accent} />
                  <View style={styles.mapPreviewDateCopy}>
                    {humanDate.headline ? (
                      <Text style={styles.mapPreviewHeadline}>
                        {humanDate.headline}
                      </Text>
                    ) : null}
                    <Text style={styles.mapPreviewDate} numberOfLines={2}>
                      {humanDate.startLine}
                    </Text>
                  </View>
                </View>
              ) : null}

              {canNavigate ? (
                <TouchableOpacity
                  style={styles.locationRow}
                  onPress={(e) => {
                    e.stopPropagation?.();
                    onNavigate?.();
                  }}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={`Itinéraire vers ${locationLabel}`}
                  activeOpacity={0.7}
                >
                  {locationContent}
                </TouchableOpacity>
              ) : (
                <View style={styles.locationRow}>{locationContent}</View>
              )}
            </View>

            {showSchedulePanel ? (
              <View style={styles.schedulePanel}>
                <View style={styles.scheduleBlock}>
                  <Text style={styles.scheduleLabel}>DÉBUT</Text>
                  <Text style={styles.scheduleDate} numberOfLines={2}>
                    {humanDate.startDate}
                  </Text>
                  <View style={styles.scheduleTimeRow}>
                    <Clock size={12} color={CARD_THEME.accent} />
                    <Text style={styles.scheduleTime}>{humanDate.startTime}</Text>
                  </View>
                </View>
                <View style={styles.scheduleDivider} />
                <View style={styles.scheduleBlock}>
                  <Text style={styles.scheduleLabel}>FIN</Text>
                  <Text style={styles.scheduleDate} numberOfLines={2}>
                    {humanDate.endDate}
                  </Text>
                  <View style={styles.scheduleTimeRow}>
                    <Clock size={12} color={CARD_THEME.accent} />
                    <Text style={styles.scheduleTime}>{humanDate.endTime}</Text>
                  </View>
                </View>
              </View>
            ) : usesCleanBody ? null : (
              <View style={styles.compactScheduleCol}>
                {humanDate.headline ? <Text style={styles.headline}>{humanDate.headline}</Text> : null}
                <Text style={styles.compactDateLine} numberOfLines={3}>
                  {humanDate.startLine}
                </Text>
              </View>
            )}
          </View>

          {showMetaBadges ? (
            <View style={styles.metaBadgesRow}>
              {showAccessBadge ? (
                <View style={styles.metaBadge}>
                  <DateIcon size={12} color={CARD_THEME.accent} />
                  <Text style={styles.metaBadgeText}>{accessLabel}</Text>
                </View>
              ) : null}
              {showViewsBadge ? (
                <View style={styles.metaBadge}>
                  <Eye size={12} color={CARD_THEME.accent} />
                  <Text style={styles.metaBadgeText}>{viewsLabel}</Text>
                </View>
              ) : null}
              {temporal === 'cancelled' ? (
                <View style={[styles.metaBadge, styles.cancelledBadge]}>
                  <Text style={styles.cancelledText}>Annulé</Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {showEngagement ? (
            <View
              style={[styles.socialRow, onShare ? styles.socialRowWithShare : null]}
              accessible={!onShare}
              accessibilityRole={onShare ? undefined : 'text'}
              accessibilityLabel={onShare ? undefined : [socialLabel, echoesLabel].filter(Boolean).join(', ')}
            >
              {showSocialAvatars ? (
                <View style={styles.likerStack} accessible={false}>
                  {visibleLikers.map((liker, index) => (
                    <UserAvatar
                      key={liker.id}
                      uri={liker.avatar_url}
                      name={liker.display_name}
                      size={22}
                      style={[styles.likerAvatar, { marginLeft: index === 0 ? 0 : -8, zIndex: visibleLikers.length - index }]}
                    />
                  ))}
                </View>
              ) : null}
              {socialLabel ? (
                <Text
                  style={styles.socialText}
                  numberOfLines={1}
                  accessibilityLabel={onShare ? [socialLabel, echoesLabel].filter(Boolean).join(', ') : undefined}
                >
                  {socialLabel}
                </Text>
              ) : null}
              {socialLabel && echoesLabel ? <Text style={styles.socialSeparator}>·</Text> : null}
              {echoesLabel ? (
                <Text style={styles.echoesText} numberOfLines={1}>
                  {echoesLabel}
                </Text>
              ) : null}
              {onShare ? (
                <View style={styles.socialShare}>
                  <EventShareButton
                    compact={compactShare}
                    onPress={onShare}
                    accessibilityLabel={`Partager ${event.title}`}
                  />
                </View>
              ) : null}
            </View>
          ) : null}

          {showFooter ? (
            <View style={styles.footerRow}>
              <View style={styles.statsCol} />
              <View style={styles.ctaColFavorite}>
                {participating ? (
                  <Text style={styles.participatingLabel}>{EVENT_CARD_CTA.favoriteParticipating}</Text>
                ) : null}
                <View style={styles.favoriteActionsRow}>
                  {temporal !== 'past' && !primaryDisabled ? (
                    <TouchableOpacity
                      style={[styles.primaryCta, primaryDisabled && styles.primaryCtaDisabled]}
                      onPress={handlePrimaryPress}
                      disabled={primaryDisabled}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.primaryCtaText}>
                        {participating ? 'Itinéraire' : primaryCta}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    style={styles.secondaryCta}
                    onPress={onSecondaryAction ?? onPress}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.secondaryCtaText}>{EVENT_CARD_CTA.favoriteDetails}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
};

export const EventCard = React.memo(EventCardComponent);

const styles = StyleSheet.create({
  card: {
    width: '100%',
    borderRadius: EVENT_CARD_RADIUS,
    overflow: 'hidden',
    backgroundColor: 'transparent',
    marginBottom: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.brand.line,
  },
  cardNoMargin: {
    marginBottom: 0,
  },
  cardFloating: {
    backgroundColor: colors.brand.page,
    borderBottomWidth: 0,
  },
  mediaWrap: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: colors.brand.page,
  },
  mediaImage: {
    width: '100%',
    resizeMode: 'cover',
  },
  mediaGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '55%',
  },
  mediaTopRow: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  badgeCol: {
    flex: 1,
    gap: spacing.xs,
    paddingRight: spacing.sm,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  tagBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(244,251,246,0.92)',
  },
  tagText: {
    fontSize: 11,
    fontWeight: '700',
    color: CARD_THEME.text,
  },
  body: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    gap: 6,
  },
  bodyCompact: {
    padding: spacing.sm,
    gap: 6,
  },
  bodyMapPreview: {
    minHeight: MAP_PREVIEW_BODY_MIN_HEIGHT,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  mainCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  title: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '800',
    color: colors.brand.text,
    letterSpacing: -0.3,
  },
  titleCompact: {
    fontSize: 17,
    lineHeight: 21,
  },
  titleMapPreview: {
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: -0.15,
  },
  description: {
    ...typography.bodySmall,
    color: colors.brand.textSecondary,
    lineHeight: 18,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexWrap: 'wrap',
    marginTop: 2,
  },
  locationText: {
    ...typography.bodySmall,
    color: colors.brand.text,
    fontWeight: '600',
    flexShrink: 1,
  },
  locationTextTappable: {
    textDecorationLine: 'underline',
    textDecorationColor: 'rgba(124, 181, 24, 0.45)',
  },
  distanceInline: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    marginLeft: 4,
  },
  mapPreviewDateRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    marginTop: 2,
  },
  mapPreviewDateCopy: {
    flex: 1,
    minWidth: 0,
  },
  mapPreviewHeadline: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    color: CARD_THEME.accent,
  },
  mapPreviewDate: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: colors.brand.textSecondary,
  },
  schedulePanel: {
    width: '38%',
    maxWidth: 140,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    gap: 4,
  },
  scheduleBlock: {
    gap: 2,
  },
  scheduleLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.brand.textSecondary,
    letterSpacing: 0.5,
  },
  scheduleDate: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.brand.text,
    lineHeight: 14,
  },
  scheduleTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  scheduleTime: {
    fontSize: 11,
    fontWeight: '700',
    color: CARD_THEME.accent,
  },
  scheduleDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  compactScheduleCol: {
    maxWidth: '40%',
    alignItems: 'flex-end',
    gap: 2,
  },
  compactDateLine: {
    fontSize: 11,
    color: colors.brand.textSecondary,
    textAlign: 'right',
    fontWeight: '600',
  },
  headline: {
    fontSize: 12,
    fontWeight: '700',
    color: CARD_THEME.accent,
  },
  metaBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  metaBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.brand.text,
  },
  cancelledBadge: {
    backgroundColor: 'rgba(239,68,68,0.12)',
    borderColor: 'rgba(239,68,68,0.25)',
  },
  cancelledText: {
    color: CARD_THEME.error,
    fontSize: 11,
    fontWeight: '700',
  },
  socialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: 2,
    minHeight: 22,
  },
  socialRowWithShare: {
    minHeight: 34,
  },
  socialShare: {
    marginLeft: 'auto',
    flexShrink: 0,
  },
  likerStack: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 4,
  },
  likerAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: CARD_THEME.surface,
    backgroundColor: colors.brand.surfaceMuted,
  },
  socialText: {
    flexShrink: 1,
    minWidth: 0,
    fontSize: 12,
    fontWeight: '600',
    color: CARD_THEME.accent,
  },
  socialSeparator: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.brand.textSecondary,
  },
  echoesText: {
    flexShrink: 0,
    fontSize: 12,
    fontWeight: '600',
    color: colors.brand.textSecondary,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: 2,
  },
  statsCol: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  ctaColFavorite: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 4,
  },
  participatingLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: CARD_THEME.accent,
  },
  favoriteActionsRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: CARD_THEME.accent,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: borderRadius.full,
    minHeight: 44,
  },
  primaryCtaDisabled: {
    opacity: 0.45,
  },
  primaryCtaText: {
    fontSize: 12,
    fontWeight: '800',
    color: CARD_THEME.onAccent,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  secondaryCta: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: CARD_THEME.textSecondary,
    backgroundColor: 'transparent',
    minHeight: 44,
    justifyContent: 'center',
  },
  secondaryCtaText: {
    fontSize: 12,
    fontWeight: '700',
    color: CARD_THEME.textSecondary,
  },
});
