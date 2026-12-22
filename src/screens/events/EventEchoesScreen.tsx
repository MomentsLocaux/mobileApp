import type { Mention } from '@/utils/comment-mentions';
import { MentionInput } from '@/components/events/CommentMentions';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Star, Flag, Pencil, Trash2 } from 'lucide-react-native';
import { HeartIcon } from '@/components/ui/ActionIcons';
import { AppBackground, Button, Card, ScreenHeader } from '@/components/ui';
import { EchoCommentCard } from '@/components/events/EchoCommentCard';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';
import { formatEchoesListTitle } from '@/utils/relative-time';
import { useAuth } from '@/hooks';
import { useComments } from '@/hooks/useComments';
import { EventsService } from '@/services/events.service';
import { EventMediaSubmissionsService } from '@/services/event-media-submissions.service';
import { EventPhotoContributionModal } from '@/components/events/EventPhotoContributionModal';
import type { EventMediaSubmission, EventWithCreator } from '@/types/database';
import { supabase } from '@/lib/supabase/client';
import { SocialService } from '@/services/social.service';
import ReportReasonModal from '@/components/moderation/ReportReasonModal';
import { ReportService } from '@/services/report.service';
import { askToConfirmReport, confirmReportFailed, confirmReportSubmitted } from '@/utils/report-feedback';
import type { ReportReasonCode } from '@/constants/report-reasons';
import { features } from '@/config/features';
import { GuestGateModal } from '@/components/auth/GuestGateModal';
import { getCommunityPhotoEligibility } from '@/utils/community-photo-eligibility';
import { isEventOrganizerOwner } from '@/utils/event-organizer';

export default function EventEchoesScreen() {
  const { id, commentId } = useLocalSearchParams<{ id: string; commentId?: string }>();
  const router = useRouter();
  const { profile, session } = useAuth();
  const isGuest = !session;
  const [guestGate, setGuestGate] = useState('');
  const { comments, loading: loadingComments, addComment, reload: reloadComments, editComment, removeComment } = useComments(id || '');

  const [event, setEvent] = useState<EventWithCreator | null>(null);
  const [tab, setTab] = useState<'reviews' | 'organizer' | 'community'>('reviews');
  const [communityPhotos, setCommunityPhotos] = useState<EventMediaSubmission[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [commentText, setCommentText] = useState('');
  const [commentRating, setCommentRating] = useState<number | null>(null);
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [contribVisible, setContribVisible] = useState(false);
  const [hasCheckedIn, setHasCheckedIn] = useState(false);
  const [likedCommentIds, setLikedCommentIds] = useState<Set<string>>(new Set());
  const [likingCommentId, setLikingCommentId] = useState<string | null>(null);
  const [reportVisible, setReportVisible] = useState(false);
  const [reportCommentId, setReportCommentId] = useState<string | null>(null);
  const [reportedCommentIds, setReportedCommentIds] = useState<Set<string>>(new Set());
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);

  const isOwner = isEventOrganizerOwner(profile?.id, event);
  const isAdmin = profile?.role === 'admin' || profile?.role === 'moderateur';
  const communityPhotoEligibility = getCommunityPhotoEligibility({
    authenticated: !isGuest,
    checkinEnabled: features.checkin,
    isOwner,
    isAdmin,
    hasCheckedIn,
  });
  const target = comments.find(c => c.id === commentId);
  const targetRoot = target?.parent_comment_id || target?.id;
  const rootComments = useMemo(
    () => comments.filter((comment) => !comment.parent_comment_id && !comment.album_post_id)
      .sort((a, b) => Number(b.id === targetRoot) - Number(a.id === targetRoot)),
    [comments, targetRoot],
  );
  const repliesByParent = useMemo(() => {
    const map = new Map<string, typeof comments>();
    comments
      .filter((comment) => !!comment.parent_comment_id)
      .forEach((comment) => {
        const parentId = comment.parent_comment_id as string;
        const rows = map.get(parentId) ?? [];
        if (comment.id === commentId) rows.unshift(comment);
        else rows.push(comment);
        map.set(parentId, rows);
      });
    return map;
  }, [comments, commentId]);

  const organizerUrls = useMemo(() => {
    const urls = [event?.cover_url, ...((event?.media || []).map((m) => m.url).filter(Boolean) as string[])].filter(Boolean) as string[];
    return Array.from(new Set(urls));
  }, [event]);

  const loadCheckinStatus = useCallback(async (eventId: string) => {
    if (!features.checkin || !profile?.id) {
      setHasCheckedIn(false);
      return;
    }
    const { count } = await supabase
      .from('event_checkins')
      .select('id', { head: true, count: 'exact' })
      .eq('event_id', eventId)
      .eq('user_id', profile.id);
    setHasCheckedIn((count || 0) > 0);
  }, [profile?.id]);

  const loadData = useCallback(async () => {
    if (!id) return;
    try {
      const evt = await EventsService.getEventById(id);
      setEvent(evt);
      setLoadingPhotos(true);
      const approved = await EventMediaSubmissionsService.listApproved(id);
      setCommunityPhotos(approved);
      await loadCheckinStatus(id);
    } catch (e) {
      console.warn('load echoes screen', e);
    } finally {
      setLoadingPhotos(false);
    }
  }, [id, loadCheckinStatus]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const loadLikedComments = useCallback(async () => {
    if (isGuest || !comments.length) {
      setLikedCommentIds(new Set());
      return;
    }
    const ids = comments.map((comment) => comment.id);
    const { data, error } = await supabase
      .from('comment_likes')
      .select('comment_id')
      .in('comment_id', ids);
    if (error) {
      console.warn('load liked comments', error);
      return;
    }
    const liked = new Set((data || []).map((row: any) => row.comment_id as string));
    setLikedCommentIds(liked);
  }, [comments, isGuest]);

  useEffect(() => {
    loadLikedComments();
  }, [loadLikedComments]);

  const handleAddPhoto = () => {
    if (!event) return;
    if (communityPhotoEligibility.reason === 'sign_in') {
      setGuestGate('Proposer une photo');
      return;
    }
    if (communityPhotoEligibility.reason === 'checkin_required') {
      Alert.alert('Check-in requis', 'Vous devez faire un check-in pour ajouter une photo.');
      return;
    }
    setContribVisible(true);
  };

  const handleSubmitComment = async () => {
    if (isGuest) return;
    if (!commentText.trim()) return;
    setSubmittingComment(true);
    try {
      if (editingCommentId) {
        const previous = comments.find(c => c.id === editingCommentId);
        await editComment(editingCommentId, commentText, mentions.length || previous?.mentions?.length ? mentions : undefined);
        setEditingCommentId(null);
      } else if (replyTo) {
        await addComment(commentText, null, replyTo.id, mentions);
      } else {
        await addComment(commentText, commentRating ?? undefined, null, mentions);
      }
      setCommentText(''); setMentions([]);
      setCommentRating(null);
      setReplyTo(null);
      reloadComments();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Impossible d'envoyer votre avis.";
      Alert.alert('Erreur', message);
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleStartEdit = (commentId: string, message: string) => {
    setEditingCommentId(commentId);
    setReplyTo(null);
    setCommentRating(null);
    setMentions(comments.find(c => c.id === commentId)?.mentions ?? []);
    setCommentText(message);
  };

  const handleDeleteOwnComment = (commentId: string) => {
    Alert.alert('Supprimer ce commentaire', 'Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          void removeComment(commentId).catch(() => {
            Alert.alert('Erreur', 'Impossible de supprimer ce commentaire pour le moment.');
          });
        },
      },
    ]);
  };

  const handleToggleCommentLike = async (commentId: string) => {
    if (isGuest || !profile?.id || likingCommentId) {
      if (isGuest) setGuestGate('Aimer un commentaire');
      return;
    }
    setLikingCommentId(commentId);
    try {
      await SocialService.likeComment(profile.id, commentId);
      setLikedCommentIds((prev) => {
        const next = new Set(prev);
        if (next.has(commentId)) {
          next.delete(commentId);
        } else {
          next.add(commentId);
        }
        return next;
      });
    } catch (error) {
      Alert.alert('Erreur', "Impossible de mettre à jour le like pour l'instant.");
    } finally {
      setLikingCommentId(null);
    }
  };

  const handleOpenReport = (commentId: string) => {
    if (isGuest) {
      setGuestGate('Signaler un commentaire');
      return;
    }
    setReportCommentId(commentId);
    setReportVisible(true);
  };

  const handleReportComment = async (reason: ReportReasonCode) => {
    if (!reportCommentId) return;
    const commentId = reportCommentId;
    setReportVisible(false);
    setReportCommentId(null);
    const confirmed = await askToConfirmReport('Êtes-vous sûr de vouloir signaler ce commentaire ?');
    if (!confirmed) return;
    try {
      await ReportService.comment(commentId, { reason });
      setReportedCommentIds((prev) => {
        const next = new Set(prev);
        next.add(commentId);
        return next;
      });
      confirmReportSubmitted('Merci, notre équipe de modération va examiner ce commentaire.');
    } catch {
      confirmReportFailed();
    }
  };

  if (!event) {
    return (
      <View style={styles.centered}>
        <AppBackground />
        <ActivityIndicator color={colors.brand.secondary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppBackground />
      <ScreenHeader title={formatEchoesListTitle(rootComments.length)} onBack={() => router.back()} />

      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabRow}
        style={styles.tabScroller}
      >
        <TouchableOpacity
          style={[styles.tab, tab === 'reviews' && styles.tabActive]}
          onPress={() => setTab('reviews')}
          accessibilityRole="button"
          accessibilityState={{ selected: tab === 'reviews' }}
          accessibilityLabel="Avis et commentaires"
        >
          <Text style={[styles.tabText, tab === 'reviews' && styles.tabTextActive]}>Avis et commentaires</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, tab === 'organizer' && styles.tabActive]}
          onPress={() => setTab('organizer')}
          accessibilityRole="button"
          accessibilityState={{ selected: tab === 'organizer' }}
          accessibilityLabel="Photos orga"
        >
          <Text style={[styles.tabText, tab === 'organizer' && styles.tabTextActive]}>Photos orga</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, tab === 'community' && styles.tabActive]}
          onPress={() => setTab('community')}
          accessibilityRole="button"
          accessibilityState={{ selected: tab === 'community' }}
          accessibilityLabel="Photos communauté"
        >
          <Text style={[styles.tabText, tab === 'community' && styles.tabTextActive]}>Photos communauté</Text>
        </TouchableOpacity>
      </ScrollView>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {tab === 'reviews' ? (
          <>
            {loadingComments ? (
              <ActivityIndicator color={colors.brand.secondary} />
            ) : rootComments.length === 0 ? (
              <Text style={styles.muted}>Aucun avis pour le moment</Text>
            ) : (
              rootComments.map((comment, index) => {
                const replies = repliesByParent.get(comment.id) || [];
                return (
                  <View
                    key={comment.id}
                    style={[styles.thread, index < rootComments.length - 1 && styles.threadDivider]}
                  >
                    {comment.id === commentId && <Text style={styles.commentActionText}>Ta mention</Text>}
                    <EchoCommentCard comment={comment} />
                    <View style={styles.commentActions}>
                      <TouchableOpacity
                        style={styles.commentAction}
                        onPress={() => handleToggleCommentLike(comment.id)}
                        disabled={likingCommentId === comment.id}
                      >
                        <HeartIcon
                          size={14}
                          color={colors.brand.error}
                          fill={likedCommentIds.has(comment.id) ? colors.brand.error : 'transparent'}
                        />
                        <Text
                          style={[
                            styles.commentActionText,
                            likedCommentIds.has(comment.id) && styles.commentActionTextActive,
                          ]}
                        >
                          {likedCommentIds.has(comment.id) ? 'Aimé' : 'Aimer'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.commentAction}
                        onPress={() =>
                          setReplyTo({
                            id: comment.id,
                            name: comment.author?.display_name || 'Utilisateur',
                          })
                        }
                      >
                        <Text style={styles.commentActionText}>Répondre</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.commentAction} onPress={() => handleOpenReport(comment.id)}>
                        <Flag
                          size={14}
                          color={reportedCommentIds.has(comment.id) ? colors.warning[500] : colors.brand.textSecondary}
                          fill={reportedCommentIds.has(comment.id) ? colors.warning[500] : 'transparent'}
                        />
                        <Text
                          style={[
                            styles.commentActionText,
                            reportedCommentIds.has(comment.id) && styles.commentActionTextReported,
                          ]}
                        >
                          {reportedCommentIds.has(comment.id) ? 'Signalé' : 'Signaler'}
                        </Text>
                      </TouchableOpacity>
                      {profile?.id === comment.author_id ? (
                        <>
                          <TouchableOpacity
                            style={styles.commentAction}
                            onPress={() => handleStartEdit(comment.id, comment.message)}
                          >
                            <Pencil size={14} color={colors.brand.textSecondary} />
                            <Text style={styles.commentActionText}>Modifier</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.commentAction}
                            onPress={() => handleDeleteOwnComment(comment.id)}
                          >
                            <Trash2 size={14} color={colors.error[500]} />
                            <Text style={[styles.commentActionText, { color: colors.error[500] }]}>Supprimer</Text>
                          </TouchableOpacity>
                        </>
                      ) : null}
                    </View>

                    {replies.length > 0 ? (
                      <View style={styles.repliesWrap}>
                        {replies.map((reply) => (
                          <View key={reply.id} style={styles.replyItem}>
                            {reply.id === commentId && <Text style={styles.commentActionText}>Ta mention</Text>}
                            <EchoCommentCard comment={reply} size="reply" />
                            <View style={styles.commentActions}>
                              <TouchableOpacity
                                style={styles.commentAction}
                                onPress={() => handleToggleCommentLike(reply.id)}
                                disabled={likingCommentId === reply.id}
                              >
                                <HeartIcon
                                  size={13}
                                  color={colors.brand.error}
                                  fill={likedCommentIds.has(reply.id) ? colors.brand.error : 'transparent'}
                                />
                                <Text
                                  style={[
                                    styles.commentActionText,
                                    likedCommentIds.has(reply.id) && styles.commentActionTextActive,
                                  ]}
                                >
                                  {likedCommentIds.has(reply.id) ? 'Aimé' : 'Aimer'}
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity style={styles.commentAction} onPress={() => handleOpenReport(reply.id)}>
                                <Flag
                                  size={13}
                                  color={reportedCommentIds.has(reply.id) ? colors.warning[500] : colors.brand.textSecondary}
                                  fill={reportedCommentIds.has(reply.id) ? colors.warning[500] : 'transparent'}
                                />
                                <Text
                                  style={[
                                    styles.commentActionText,
                                    reportedCommentIds.has(reply.id) && styles.commentActionTextReported,
                                  ]}
                                >
                                  {reportedCommentIds.has(reply.id) ? 'Signalé' : 'Signaler'}
                                </Text>
                              </TouchableOpacity>
                              {profile?.id === reply.author_id ? (
                                <>
                                  <TouchableOpacity
                                    style={styles.commentAction}
                                    onPress={() => handleStartEdit(reply.id, reply.message)}
                                  >
                                    <Pencil size={13} color={colors.brand.textSecondary} />
                                    <Text style={styles.commentActionText}>Modifier</Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    style={styles.commentAction}
                                    onPress={() => handleDeleteOwnComment(reply.id)}
                                  >
                                    <Trash2 size={13} color={colors.error[500]} />
                                    <Text style={[styles.commentActionText, { color: colors.error[500] }]}>Supprimer</Text>
                                  </TouchableOpacity>
                                </>
                              ) : null}
                            </View>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}

            {!isGuest ? (
              <Card padding="md" style={styles.card}>
                <Text style={styles.label}>{editingCommentId ? 'Modifier votre commentaire' : 'Votre avis'}</Text>
                {editingCommentId ? (
                  <View style={styles.replyContext}>
                    <Text style={styles.replyContextText}>Modification en cours</Text>
                    <TouchableOpacity
                      onPress={() => {
                        setEditingCommentId(null);
                        setCommentText(''); setMentions([]);
                      }}
                    >
                      <Text style={styles.replyCancel}>Annuler</Text>
                    </TouchableOpacity>
                  </View>
                ) : replyTo ? (
                  <View style={styles.replyContext}>
                    <Text style={styles.replyContextText}>Réponse à {replyTo.name}</Text>
                    <TouchableOpacity onPress={() => setReplyTo(null)}>
                      <Text style={styles.replyCancel}>Annuler</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map((v) => {
                      const active = (commentRating ?? 0) >= v;
                      return (
                        <TouchableOpacity key={v} onPress={() => setCommentRating(v)}>
                          <Star size={20} color={active ? '#FBBF24' : colors.neutral[500]} fill={active ? '#FBBF24' : 'transparent'} />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
                <MentionInput mentions={mentions} onMentionsChange={setMentions} editable={!submittingComment} maxLength={4000}
                  style={styles.commentInput}
                  placeholder={replyTo ? 'Rédiger votre réponse' : 'Partager votre avis'}
                  placeholderTextColor={colors.brand.textSecondary}
                  value={commentText}
                  onChangeText={setCommentText}
                  multiline
                />
                <Button title={editingCommentId ? 'Enregistrer' : 'Publier'} onPress={handleSubmitComment} loading={submittingComment} disabled={!commentText.trim()} fullWidth />
              </Card>
            ) : null}
          </>
        ) : null}

        {tab === 'organizer' ? (
          organizerUrls.length === 0 ? (
            <Text style={styles.muted}>Aucune photo organisateur</Text>
          ) : (
            <View style={styles.grid}>
              {organizerUrls.map((url) => (
                <Image key={url} source={{ uri: url }} style={styles.photo} />
              ))}
            </View>
          )
        ) : null}

        {tab === 'community' ? (
          <>
            {loadingPhotos ? (
              <ActivityIndicator color={colors.brand.secondary} />
            ) : communityPhotos.length === 0 ? (
              <Text style={styles.muted}>Aucune photo communauté</Text>
            ) : (
              <View style={styles.grid}>
                {communityPhotos.map((photo) => (
                  <Image key={photo.id} source={{ uri: photo.url }} style={styles.photo} />
                ))}
              </View>
            )}

            <Button title="Ajouter une photo" onPress={handleAddPhoto} fullWidth style={{ marginTop: spacing.md }} />
          </>
        ) : null}
      </ScrollView>

      {event && profile?.id ? (
        <EventPhotoContributionModal
          visible={contribVisible}
          eventId={event.id}
          userId={profile.id}
          onClose={() => setContribVisible(false)}
          onSubmitted={() => loadData()}
        />
      ) : null}

      <ReportReasonModal
        visible={reportVisible}
        onClose={() => {
          setReportVisible(false);
          setReportCommentId(null);
        }}
        onSelect={handleReportComment}
      />
      <GuestGateModal
        visible={!!guestGate}
        title={guestGate}
        onClose={() => setGuestGate('')}
        onSignUp={() => {
          setGuestGate('');
          router.push('/auth/register' as any);
        }}
        onSignIn={() => {
          setGuestGate('');
          router.push('/auth/login' as any);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand.page },
  tabScroller: {
    flexGrow: 0,
    marginBottom: spacing.md,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingRight: spacing.xl,
  },
  tab: {
    flexShrink: 0,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    backgroundColor: colors.brand.surfaceMuted,
  },
  tabActive: { backgroundColor: colors.brand.secondary },
  tabText: { ...typography.bodySmall, color: colors.brand.textSecondary },
  tabTextActive: { color: colors.brand.onAccent, fontWeight: '700' },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  card: { marginBottom: spacing.sm, marginTop: spacing.md },
  thread: {
    paddingBottom: spacing.lg,
  },
  threadDivider: {
    marginBottom: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(26, 51, 41, 0.12)',
  },
  commentActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  commentAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  commentActionText: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    fontWeight: '600',
  },
  commentActionTextActive: {
    color: colors.error[500],
  },
  commentActionTextReported: {
    color: colors.warning[500],
  },
  repliesWrap: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(26, 51, 41, 0.12)',
    gap: spacing.md,
  },
  replyItem: {
    marginLeft: spacing.sm,
    paddingLeft: spacing.md,
    borderLeftWidth: 2,
    borderLeftColor: 'rgba(26, 51, 41, 0.12)',
    gap: spacing.xs,
  },
  muted: { ...typography.bodySmall, color: colors.brand.textSecondary },
  label: { ...typography.caption, color: colors.brand.textSecondary, marginBottom: spacing.xs },
  replyContext: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.brand.line,
  },
  replyContextText: {
    ...typography.bodySmall,
    color: colors.brand.secondary,
    fontWeight: '700',
  },
  replyCancel: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    fontWeight: '700',
  },
  starsRow: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm },
  commentInput: {
    ...typography.body,
    backgroundColor: colors.brand.surfaceMuted,
    borderWidth: 1.5,
    borderColor: colors.primary[200],
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    minHeight: 90,
    textAlignVertical: 'top',
    color: colors.brand.text,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  photo: {
    width: 110,
    height: 110,
    borderRadius: borderRadius.md,
    backgroundColor: colors.brand.surfaceMuted,
  },
});
