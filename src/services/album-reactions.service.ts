import { supabase } from '@/lib/supabase/client';
import {
  createAlbumPostReactionState,
  type AlbumPostReactionState,
  type AlbumReactionType,
} from '@/utils/album-post-reactions';

const REACTIONS = new Set<AlbumReactionType>(['love', 'applause', 'fire']);

const asCount = (value: unknown) => {
  const count = Number(value);
  return Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
};

const asReaction = (value: unknown): AlbumReactionType | null =>
  typeof value === 'string' && REACTIONS.has(value as AlbumReactionType)
    ? (value as AlbumReactionType)
    : null;

const isMissing = (error: { code?: string; message?: string } | null) => {
  const code = String(error?.code || '');
  const message = String(error?.message || '').toLowerCase();
  return code === '42P01' || code === 'PGRST205' || code === 'PGRST204' || message.includes('does not exist');
};

type PostRow = {
  id: string;
  source: string;
  created_at: string;
  reaction_love_count: number;
  reaction_applause_count: number;
  reaction_fire_count: number;
};

const stateFrom = (
  row: Pick<PostRow, 'reaction_love_count' | 'reaction_applause_count' | 'reaction_fire_count'>,
  selected: AlbumReactionType | null,
): AlbumPostReactionState =>
  createAlbumPostReactionState(
    {
      love: asCount(row.reaction_love_count),
      applause: asCount(row.reaction_applause_count),
      fire: asCount(row.reaction_fire_count),
    },
    selected,
  );

export const AlbumReactionsService = {
  async set(postId: string, reaction: AlbumReactionType | null): Promise<AlbumPostReactionState> {
    const { data, error } = await supabase.rpc('set_album_post_reaction', {
      p_post_id: postId,
      p_reaction: reaction,
    });
    if (error) throw error;
    const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
    if (!row) throw new Error('Réaction indisponible');
    return createAlbumPostReactionState(
      {
        love: asCount(row.love_count),
        applause: asCount(row.applause_count),
        fire: asCount(row.fire_count),
      },
      asReaction(row.reaction),
    );
  },

  async loadForEvent(eventId: string, userId: string | null): Promise<Record<string, AlbumPostReactionState>> {
    const postsQuery = await supabase
      .from('event_album_posts')
      .select('id, source, created_at, reaction_love_count, reaction_applause_count, reaction_fire_count')
      .eq('event_id', eventId)
      .eq('status', 'published');
    if (postsQuery.error) {
      if (isMissing(postsQuery.error)) return {};
      throw postsQuery.error;
    }
    const posts = (postsQuery.data || []) as PostRow[];
    if (posts.length === 0) return {};

    const linksQuery = await supabase
      .from('event_media_submissions')
      .select('id, album_post_id')
      .eq('event_id', eventId)
      .not('album_post_id', 'is', null);
    const links = linksQuery.error || !linksQuery.data
      ? []
      : (linksQuery.data as { id: string; album_post_id: string }[]);

    const mine = new Map<string, AlbumReactionType>();
    if (userId) {
      const mineQuery = await supabase
        .from('event_album_post_reactions')
        .select('post_id, reaction')
        .eq('user_id', userId)
        .in('post_id', posts.map((post) => post.id));
      if (!mineQuery.error) {
        for (const row of mineQuery.data || []) {
          const selected = asReaction((row as { reaction?: string }).reaction);
          const postId = (row as { post_id?: string }).post_id;
          if (selected && postId) mine.set(postId, selected);
        }
      }
    }

    const byPost = new Map(posts.map((post) => [post.id, post]));
    const result: Record<string, AlbumPostReactionState> = {};
    for (const link of links) {
      const post = byPost.get(link.album_post_id);
      if (!post) continue;
      result[`submission:${link.id}`] = stateFrom(post, mine.get(post.id) ?? null);
    }
    const official = posts
      .filter((post) => post.source === 'official_import')
      .sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
    if (official) {
      result[`official:${eventId}`] = stateFrom(official, mine.get(official.id) ?? null);
    }
    return result;
  },
};
