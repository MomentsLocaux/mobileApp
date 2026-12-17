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
