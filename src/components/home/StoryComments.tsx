import React, { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { AlbumPostCommentsSheet } from '@/components/events/album/AlbumPostCommentsSheet';
import ReportReasonModal from '@/components/moderation/ReportReasonModal';
import { ReportService } from '@/services/report.service';
import { AlbumCommentsService } from '@/services/album-comments.service';
import { CommentsService } from '@/services/comments.service';
import type { CommentWithAuthor } from '@/types/database';
import type { Mention } from '@/utils/comment-mentions';

type Props = {
  eventId: string;
  userId?: string;
  postId?: string;
  parentId?: string;
  onCount?: (count: number) => void;
  onExit: () => void;
  onClose: () => void;
};

export function StoryComments({ eventId, userId, postId, parentId, onCount, onExit, onClose }: Props) {
  const router = useRouter();
  const [comments, setComments] = useState<CommentWithAuthor[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [revision, reload] = useState(0);
  const [report, setReport] = useState<string>();
  const pending = useRef(false);
  const updateCount = useRef(onCount);
  updateCount.current = onCount;

  useEffect(() => {
    let live = true;
    setLoading(true);
    setFailed(false);
    AlbumCommentsService.thread(eventId, postId, parentId).then(rows => {
      if (!live) return;
      setComments(rows);
      updateCount.current?.(rows.length);
    }).catch(() => { if (live) setFailed(true); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [eventId, parentId, postId, revision]);

  const submit = async (message: string, mentions: Mention[]) => {
    if (!userId || pending.current) return;
    pending.current = true;
    setSubmitting(true);
    try {
      if (postId) await AlbumCommentsService.create(eventId, postId, userId, message, mentions);
      else await CommentsService.create(eventId, userId, message, null, parentId ?? null, mentions);
      updateCount.current?.(comments.length + 1);
      reload(value => value + 1);
    } catch (error) {
      Alert.alert('Message non envoyé', 'Ton texte est conservé. Réessaie dans un instant.');
      throw error;
    } finally {
      pending.current = false;
      setSubmitting(false);
    }
  };

  return <>
    <AlbumPostCommentsSheet inline visible commentsOpen imageUris={[]} postAuthorName=""
      viewerId={userId} onReport={setReport} threadTitle={parentId ? 'Réponses' : 'Commentaires'}
      comments={comments} loading={loading} submitting={submitting} onSubmit={submit}
      retry={failed ? () => reload(n => n + 1) : undefined}
      onSignIn={userId ? undefined : () => { onExit(); router.push('/auth/login'); }}
      onCommentsOpenChange={open => { if (!open) onClose(); }} onClose={onExit} />
    {report && <ReportReasonModal visible onClose={() => setReport(undefined)} onSelect={reason => {
      setReport(undefined);
      void ReportService.comment(report, { reason }).then(() => Alert.alert('Signalement envoyé'))
        .catch(() => Alert.alert('Signalement impossible', 'Réessaie dans un instant.'));
    }} />}
  </>;
}
