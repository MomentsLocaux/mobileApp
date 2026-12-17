import type { Mention } from '@/utils/comment-mentions';
import type { FeatureCollection } from 'geojson';
import type { CommentWithAuthor, Event, EventWithCreator, Profile } from '@/types/database';

export interface CheckInResult {
  success: boolean;
  message?: string;
  rewards?: { lumo?: number };
}

export interface IDataProvider {
  listEvents(filters?: Record<string, unknown>): Promise<EventWithCreator[]>;
  getEventById(id: string): Promise<EventWithCreator | null>;
  listEventsByCreator?(creatorId: string): Promise<EventWithCreator[]>;
  createEvent(payload: Partial<Event>): Promise<Event>;
  updateEvent?(id: string, payload: Partial<Event>): Promise<EventWithCreator>;
  setEventMedia?(eventId: string, medias: { id?: string; url: string; order?: number }[]): Promise<void>;
  deleteEvent(id: string): Promise<boolean>;

  listComments(eventId: string): Promise<CommentWithAuthor[]>;
  createComment(payload: {
    memory?: boolean;
    mentions?: Mention[];
    eventId: string;
    authorId: string;
    message: string;
    rating?: number | null;
    parentCommentId?: string | null;
  }): Promise<CommentWithAuthor | null>;
  updateComment(id: string, message: string, mentions?: Mention[]): Promise<CommentWithAuthor | null>;
  deleteComment(id: string): Promise<boolean>;

  checkInEvent(eventId: string, lat: number, lon: number, token?: string): Promise<CheckInResult>;

  reportEvent(
    eventId: string,
    payload: { reason: string; severity?: string; details?: string; token?: string },
    token?: string,
  ): Promise<boolean>;
  reportComment(
    commentId: string,
    payload: { reason: string; severity?: string; details?: string; token?: string },
    token?: string,
  ): Promise<boolean>;
  reportProfile(
    profileId: string,
    payload: { reason: string; severity?: string; details?: string; token?: string },
    token?: string,
  ): Promise<boolean>;
  reportMedia(
    mediaId: string,
    payload: { reason: string; severity?: string; details?: string; token?: string },
    token?: string,
  ): Promise<boolean>;

  purchaseItem(
    payload: { itemId: string; method: 'lumo' | 'eur'; userId: string; token?: string },
    token?: string,
  ): Promise<boolean>;

  getProfile(userId: string): Promise<Profile | null>;
  updateProfile(
    userId: string,
    payload: Partial<Omit<Profile, 'id' | 'created_at' | 'updated_at'>>,
  ): Promise<Profile | null>;

  earnLumo(payload: { amount?: number; reason?: string; item_type?: string; item_id?: string }): Promise<any>;
  spendLumo(payload: { amount: number; reason?: string; item_type?: string; item_id?: string }): Promise<any>;

  toggleFavorite(eventId: string): Promise<boolean>;
  removeFavorite(eventId: string): Promise<void>;
  toggleInterest(eventId: string): Promise<boolean>;
  like(eventId: string): Promise<boolean>;
  unlike(eventId: string): Promise<void>;
  likeComment(commentId: string): Promise<boolean>;
  likeMedia(mediaId: string): Promise<boolean>;

  submitBug(payload: {
    category: string;
    severity: string;
    page?: string;
    description: string;
    reporterId?: string;
    attachment?: { uri: string; mimeType?: string; fileName?: string | null } | null;
  }): Promise<boolean>;

  uploadAvatar(userId: string, uri: string): Promise<string | null>;
  uploadEventCover?(userId: string, uri: string): Promise<string | null>;

  listEventsByBBox?(params: {
    ne: [number, number];
    sw: [number, number];
    limit?: number;
    includePast?: boolean;
    timeScope?: 'ongoing' | 'upcoming' | 'current' | 'all';
  }): Promise<FeatureCollection>;
  listMapViewport?(params: {
    ne: [number, number];
    sw: [number, number];
    limit?: number;
    timeScope?: 'ongoing' | 'upcoming' | 'current' | 'all';
    mergeUpcoming?: boolean;
    signal?: AbortSignal;
  }): Promise<{ events: EventWithCreator[]; featureCollection: FeatureCollection }>;
  listProposalCandidates?(params: {
    latitude: number;
    longitude: number;
    radiusKm: number;
    windowStart: string;
    windowEnd: string;
    categoryIds?: string[];
    excludeIds?: string[];
    limit?: number;
  }): Promise<EventWithCreator[]>;
  getEventsByIds?(ids: string[]): Promise<EventWithCreator[]>;
}

export interface IAuthProvider {
  signIn(email: string, password: string): Promise<{ session: any; user: any }>;
  signUp(
    email: string,
    password: string,
    options?: { data?: Record<string, string> },
  ): Promise<{ session: any; user: any }>;
  signOut(): Promise<void>;
  getSession(): Promise<any>;
  getUser(): Promise<any>;
  ensureProfile(userId: string, email: string): Promise<Profile | null>;
  requestPasswordReset(email: string, redirectTo: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  onAuthStateChange(callback: (session: any | null) => void): { unsubscribe: () => void };
}

export interface IBugsProvider {
  submitBug(payload: {
    category: string;
    severity: string;
    page?: string;
    description: string;
    reporterId?: string;
    attachment?: { uri: string; mimeType?: string; fileName?: string | null } | null;
  }): Promise<boolean>;
}
