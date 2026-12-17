import { mentionPayload, type Mention } from '@/utils/comment-mentions';
import { supabase } from '@/lib/supabase/client';
import type { CommentWithAuthor } from '@/types/database';
import { sanitizeUgcText, UGC_LIMITS } from '@/utils/ugc-sanitize';

const commentSelect = `
  *,
  author:profiles!event_comments_author_id_fkey(
    id,
    display_name,
    avatar_url
  )
`;

export const AlbumCommentsService = {
  async supportsMemories() {
    const { error } = await supabase.from('event_comments').select('is_memory').limit(0);
    return !error;
  },

  async thread(eventId: string, postId?: string, parentId?: string): Promise<CommentWithAuthor[]> {
    const { data, error } = await supabase.rpc('list_story_comments', {
      p_event: eventId, p_post: postId ?? null, p_parent: parentId ?? null,
    });
    if (!error) return data ?? [];
    if (error.code !== 'PGRST202') throw error;
    // Compatibility with the previous album schema during rollout.
    const query = supabase.from('event_comments').select(commentSelect)
      .eq('event_id', eventId).is('rating', null);
    if (postId) query.eq('album_post_id', postId);
    else query.is('album_post_id', null);
    if (parentId) query.eq('parent_comment_id', parentId);
    else query.is('parent_comment_id', null);
    const result = await query.order('created_at', { ascending: true });
    if (result.error) throw result.error;
    return (result.data ?? []) as unknown as CommentWithAuthor[];
  },

  ensureTarget: async (eventId: string, submissionId?: string | null) => {
    const { data, error } = await supabase.rpc('ensure_album_post_for_comment', {
      p_event_id: eventId,
      p_submission_id: submissionId ?? null,
    });
    if (error) throw error;
    if (typeof data !== 'string' || !data) {
      throw new Error('Publication introuvable');
    }
    return data;
  },

  list: async (albumPostId: string) => {
    const { data, error } = await supabase
      .from('event_comments')
      .select(commentSelect)
      .eq('album_post_id', albumPostId)
      .is('parent_comment_id', null)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data || []) as unknown as CommentWithAuthor[];
  },

  create: async (eventId: string, albumPostId: string, authorId: string, message: string, mentions?: Mention[]) => {
    const clean = sanitizeUgcText(message, UGC_LIMITS.comment);
    if (!clean) throw new Error('Message vide');
    const now = new Date().toISOString();
    const { error } = await supabase.from('event_comments').insert({
      event_id: eventId,
      author_id: authorId,
      album_post_id: albumPostId,
      parent_comment_id: null,
      rating: null,
      message: clean,
      ...mentionPayload(message, mentions),
      updated_at: now,
    });
    if (error) throw error;
    return clean;
  },
};
