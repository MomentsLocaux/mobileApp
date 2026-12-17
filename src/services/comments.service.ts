import { supabase } from '@/lib/supabase/client';
import type { Mention, MentionFriend } from '@/utils/comment-mentions';
import { dataProvider } from '@/data-provider';
import type { CommentWithAuthor } from '@/types/database';

export const CommentsService = {
  async mentionFriends(query: string): Promise<MentionFriend[]> {
    const { data, error } = await supabase.rpc('search_mention_friends', { p_query: query });
    if (error) throw error;
    return data ?? [];
  },
  list: (eventId: string): Promise<CommentWithAuthor[]> => dataProvider.listComments(eventId),
  create: (
    eventId: string,
    authorId: string,
    message: string,
    rating?: number | null,
    parentCommentId?: string | null,
    mentions?: Mention[],
    memory = false,
  ): Promise<CommentWithAuthor | null> =>
    dataProvider.createComment({ eventId, authorId, message, rating, parentCommentId, mentions, memory }),
  delete: (commentId: string): Promise<boolean> => dataProvider.deleteComment(commentId),
  update: (commentId: string, message: string, mentions?: Mention[]): Promise<CommentWithAuthor | null> =>
    dataProvider.updateComment(commentId, message, mentions),
};
