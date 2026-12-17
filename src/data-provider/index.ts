import { supabaseProvider } from './supabase-provider';
import { authProvider } from './auth-provider';
import type { IAuthProvider, IBugsProvider, IDataProvider } from './types';

type DataProvider = IDataProvider & IAuthProvider & IBugsProvider;

export const dataProvider: DataProvider = {
  listEvents: (filters) => supabaseProvider.listEvents(filters),
  getEventById: (id) => supabaseProvider.getEventById(id),
  createEvent: (payload) => supabaseProvider.createEvent(payload),
  updateEvent: (id, payload) => (supabaseProvider as any).updateEvent?.(id, payload),
  setEventMedia: (id, urls) => (supabaseProvider as any).setEventMedia?.(id, urls),
  deleteEvent: (id) => supabaseProvider.deleteEvent(id),

  listComments: (eventId) => supabaseProvider.listComments(eventId),
  createComment: (payload) => supabaseProvider.createComment(payload),
  updateComment: (id, message, mentions) => supabaseProvider.updateComment(id, message, mentions),
  deleteComment: (id) => supabaseProvider.deleteComment(id),

  checkInEvent: async () => {
    throw new Error('Legacy check-in API is disabled. Use CheckinService with the event-checkin Edge Function.');
  },

  reportEvent: (eventId, payload) => supabaseProvider.reportEvent(eventId, payload),
  reportComment: (commentId, payload) => supabaseProvider.reportComment(commentId, payload),
  reportProfile: (profileId, payload) => supabaseProvider.reportProfile(profileId, payload),
  reportMedia: (mediaId, payload) => supabaseProvider.reportMedia(mediaId, payload),

  purchaseItem: async () => {
    throw new Error('Shop purchases are disabled for MVP.');
  },

  getProfile: (userId) => supabaseProvider.getProfile(userId),
  updateProfile: (userId, payload) => supabaseProvider.updateProfile(userId, payload),

  earnLumo: (payload) => supabaseProvider.earnLumo(payload),
  spendLumo: (payload) => supabaseProvider.spendLumo(payload),

  toggleFavorite: (eventId) => supabaseProvider.toggleFavorite(eventId),
  removeFavorite: (eventId) => supabaseProvider.removeFavorite(eventId),
  toggleInterest: (eventId) => supabaseProvider.toggleInterest(eventId),
  like: (eventId) => supabaseProvider.like(eventId),
  unlike: (eventId) => supabaseProvider.unlike(eventId),
  likeComment: (commentId) => supabaseProvider.likeComment(commentId),
  likeMedia: (mediaId) => supabaseProvider.likeMedia(mediaId),

  listEventsByCreator: (creatorId) => supabaseProvider.listEvents({ creatorId }),
  listEventsByBBox: (params) => (supabaseProvider as any).listEventsByBBox?.(params),
  listMapViewport: (params) => (supabaseProvider as any).listMapViewport?.(params),
  listProposalCandidates: (params) => (supabaseProvider as any).listProposalCandidates?.(params),
  getEventsByIds: (ids) => (supabaseProvider as any).getEventsByIds?.(ids),
  uploadAvatar: (userId, uri) => supabaseProvider.uploadAvatar(userId, uri),
  uploadEventCover: (userId, uri) => (supabaseProvider as any).uploadEventCover?.(userId, uri),

  submitBug: (payload) => supabaseProvider.submitBug(payload),

  signIn: (email, password) => authProvider.signIn(email, password),
  signUp: (email, password, options) => authProvider.signUp(email, password, options),
  signOut: () => authProvider.signOut(),
  getSession: () => authProvider.getSession(),
  getUser: () => authProvider.getUser(),
  ensureProfile: (userId, email) => authProvider.ensureProfile(userId, email),
  requestPasswordReset: (email, redirectTo) => authProvider.requestPasswordReset(email, redirectTo),
  updatePassword: (password) => authProvider.updatePassword(password),
  onAuthStateChange: (callback) => authProvider.onAuthStateChange(callback),
};
