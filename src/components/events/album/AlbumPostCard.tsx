import React, { useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { BadgeCheck, MessageCircle, MoreHorizontal } from 'lucide-react-native';
import { EventCoverOrPlaceholder } from '@/components/events/EventCoverOrPlaceholder';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { AlbumReactionChips } from '@/components/events/album/AlbumReactionChips';
import { MOMENTS_LOCAUX_ORGANIZER_AVATAR_LOCAL } from '@/constants/branding';
import { borderRadius, colors, shadows, spacing, typography } from '@/constants/theme';
import {
  emptyAlbumReactionCounts,
  type AlbumReactionCounts,
  type AlbumReactionType,
} from '@/utils/album-post-reactions';
import { formatTimeAgo } from '@/utils/relative-time';

export type AlbumPostViewModel = {
  id: string;
  source: 'official_import' | 'organizer' | 'community';
  authorId: string | null;
  authorName: string;
  authorAvatarUrl: string | null;
  createdAt: string | null;
  caption: string | null;
  media: Array<{ id: string; uri: string }>;
  commentCount?: number;
  reactionCounts?: AlbumReactionCounts;
  viewerReaction?: AlbumReactionType | null;
};

type Props = {
  post: AlbumPostViewModel;
  category?: string | null;
  onMediaError?: (uri: string) => void;
  onPressMedia: (post: AlbumPostViewModel, index: number) => void;
  onPressComments?: (post: AlbumPostViewModel) => void;
  onPressAuthor?: (post: AlbumPostViewModel) => void;
  onPressMenu?: (post: AlbumPostViewModel) => void;
  onSelectReaction?: (post: AlbumPostViewModel, type: AlbumReactionType) => void;
  reactionsDisabled?: boolean;
};

export function AlbumPostCard({
  post,
  category,
  onMediaError,
  onPressMedia,
  onPressComments,
  onPressAuthor,
  onPressMenu,
  onSelectReaction,
  reactionsDisabled = false,
}: Props) {
  const { width } = useWindowDimensions();
  const mediaWidth = Math.max(240, width - spacing.md * 4);
  const mediaHeight = 310;
  const [mediaIndex, setMediaIndex] = useState(0);
  const official = post.source === 'official_import' || post.source === 'organizer';
  const roleLabel = official ? 'Organisateur' : 'Membre de la communauté';
  const reactionCounts = post.reactionCounts || emptyAlbumReactionCounts();

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Pressable
          style={styles.identity}
          disabled={!onPressAuthor}
          onPress={() => onPressAuthor?.(post)}
          accessibilityRole={onPressAuthor ? 'button' : undefined}
          accessibilityLabel={onPressAuthor ? `Profil de ${post.authorName}` : undefined}
        >
          {post.source === 'official_import' ? (
            <Image source={MOMENTS_LOCAUX_ORGANIZER_AVATAR_LOCAL} style={styles.officialAvatar} />
          ) : (
            <UserAvatar uri={post.authorAvatarUrl} name={post.authorName} size={42} />
          )}
          <View style={styles.identityCopy}>
            <View style={styles.authorNameRow}>
              <Text style={styles.authorName} numberOfLines={1}>
                {post.authorName}
              </Text>
              {official ? (
                <BadgeCheck
                  size={16}
                  color={colors.brand.secondary}
                  fill={colors.brand.tint}
                  accessibilityLabel="Organisateur vérifié"
                />
              ) : null}
            </View>
            <Text style={styles.authorMeta} numberOfLines={1}>
              {roleLabel}
              {post.createdAt ? ` · ${formatTimeAgo(post.createdAt).toLocaleLowerCase('fr-FR')}` : ''}
            </Text>
          </View>
        </Pressable>
        {onPressMenu ? (
          <Pressable
            style={styles.menu}
            onPress={() => onPressMenu(post)}
            accessibilityRole="button"
            accessibilityLabel={`Actions pour la publication de ${post.authorName}`}
          >
            <MoreHorizontal size={22} color={colors.brand.text} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.mediaClip}>
        <FlatList
          data={post.media}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item.id}
          getItemLayout={(_, index) => ({
            length: mediaWidth,
            offset: mediaWidth * index,
            index,
          })}
          onMomentumScrollEnd={(event) => {
            setMediaIndex(Math.round(event.nativeEvent.contentOffset.x / mediaWidth));
          }}
          renderItem={({ item, index }) => (
            <Pressable
              onPress={() => onPressMedia(post, index)}
              accessibilityRole="imagebutton"
              accessibilityLabel={`Ouvrir la photo ${index + 1} sur ${post.media.length}`}
            >
              <EventCoverOrPlaceholder
                uri={item.uri}
                category={category}
                height={mediaHeight}
                variant="detail"
                recyclingKey={`album-post-${item.id}`}
                contentFit="contain"
                style={[styles.media, { width: mediaWidth, height: mediaHeight }]}
                onError={onMediaError}
              />
            </Pressable>
          )}
        />
        {post.media.length > 1 ? (
          <View style={styles.mediaCount} pointerEvents="none">
            <Text style={styles.mediaCountText}>
              {mediaIndex + 1}/{post.media.length}
            </Text>
          </View>
        ) : null}
      </View>

      {post.caption ? <Text style={styles.caption}>{post.caption}</Text> : null}

      <AlbumReactionChips
        counts={reactionCounts}
        selected={post.viewerReaction || null}
        disabled={reactionsDisabled}
        onSelect={(type) => onSelectReaction?.(post, type)}
      />

      {onPressComments ? (
        <Pressable
          style={styles.comments}
          hitSlop={8}
          onPress={() => onPressComments(post)}
          accessibilityRole="button"
          accessibilityLabel={
            post.commentCount
              ? `Voir les ${post.commentCount} commentaires`
              : 'Voir les commentaires'
          }
        >
          <MessageCircle size={20} color={colors.brand.text} />
          <Text style={styles.commentsText}>
            {post.commentCount
              ? `${post.commentCount} commentaire${post.commentCount > 1 ? 's' : ''}`
              : 'Commentaires'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.md,
    marginVertical: spacing.sm,
    padding: spacing.sm,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.brand.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.brand.line,
    ...shadows.sm,
  },
  header: {
    minHeight: 54,
    paddingHorizontal: spacing.xs,
    paddingBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  identity: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  officialAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  identityCopy: {
    flex: 1,
    minWidth: 0,
  },
  authorNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minWidth: 0,
  },
  authorName: {
    ...typography.bodySmall,
    color: colors.brand.text,
    fontWeight: '800',
    flexShrink: 1,
  },
  authorMeta: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  menu: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaClip: {
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    backgroundColor: colors.brand.ink,
    position: 'relative',
  },
  media: {
    height: 310,
    backgroundColor: colors.brand.ink,
  },
  mediaCount: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
    backgroundColor: 'rgba(26,51,41,0.78)',
  },
  mediaCountText: {
    ...typography.caption,
    color: colors.neutral[0],
    fontWeight: '800',
  },
  caption: {
    ...typography.bodySmall,
    color: colors.brand.text,
    lineHeight: 20,
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.sm,
  },
  comments: {
    minHeight: 44,
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  commentsText: {
    ...typography.bodySmall,
    color: colors.brand.text,
    fontWeight: '600',
  },
});
