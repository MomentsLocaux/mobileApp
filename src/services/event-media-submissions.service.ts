import { supabase } from '@/lib/supabase/client';
import type { EventMediaSubmission } from '@/types/database';

const MAX_SUBMISSIONS_PER_EVENT = 5;

export type EventMediaSubmissionWithAuthor = EventMediaSubmission & {
  author: {
    id: string;
    display_name: string | null;
    avatar_url: string | null;
  } | null;
};

const formatError = (error: any, context: string) => {
  const message =
    (typeof error?.message === 'string' && error.message) || (typeof error === 'string' && error) || 'Erreur Supabase';
  return new Error(`[${context}] ${message}`);
};

export const EventMediaSubmissionsService = {
  listApproved: async (eventId: string) => {
    const { data, error } = await supabase
      .from('event_media_submissions')
      .select('*')
      .eq('event_id', eventId)
      .eq('status', 'approved')
      .order('created_at', { ascending: false });
    if (error) throw formatError(error, 'listApproved');
    return (data || []) as EventMediaSubmission[];
  },

  listApprovedWithAuthors: async (eventId: string) => {
    const { data, error } = await supabase
      .from('event_media_submissions')
      .select(
        `
          *,
          author:profiles!event_media_submissions_author_id_fkey(
            id,
            display_name,
            avatar_url
          )
        `,
      )
      .eq('event_id', eventId)
      .eq('status', 'approved')
      .order('created_at', { ascending: false });
    if (error) throw formatError(error, 'listApprovedWithAuthors');
    return (data || []) as unknown as EventMediaSubmissionWithAuthor[];
  },

  listPendingForEvent: async (eventId: string) => {
    const { data, error } = await supabase
      .from('event_media_submissions')
      .select('*')
      .eq('event_id', eventId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });
    if (error) throw formatError(error, 'listPendingForEvent');
    return (data || []) as EventMediaSubmission[];
  },

  submit: async (payload: {
    eventId: string;
    authorId: string;
    upload: () => Promise<string>;
    maxPerEvent?: number;
  }) => {
    const maxPerEvent = payload.maxPerEvent ?? MAX_SUBMISSIONS_PER_EVENT;
    const { count, error: countError } = await supabase
      .from('event_media_submissions')
      .select('id', { count: 'exact', head: true })
      .eq('event_id', payload.eventId)
      .eq('author_id', payload.authorId)
      .in('status', ['pending', 'approved']);
    if (countError) throw formatError(countError, 'submit-count');
    if (typeof count === 'number' && count >= maxPerEvent) {
      return {
        success: false,
        message: `Limite atteinte: ${maxPerEvent} photos max pour cet événement.`,
      };
    }

    const { data, error } = await supabase
      .from('event_media_submissions')
      .insert({
        event_id: payload.eventId,
        author_id: payload.authorId,
        url: await payload.upload(),
        status: 'pending',
      })
      .select('*')
      .single();
    if (error) throw formatError(error, 'submit');
    return { success: true, submission: data as EventMediaSubmission };
  },

  updateStatus: async (payload: {
    submissionId: string;
    status: 'approved' | 'rejected';
    reviewerId?: string | null;
  }) => {
    const { data, error } = await supabase
      .from('event_media_submissions')
      .update({
        status: payload.status,
        reviewed_by: payload.reviewerId ?? null,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', payload.submissionId)
      .select('*')
      .single();
    if (error) throw formatError(error, 'updateStatus');
    return data as EventMediaSubmission;
  },
};
