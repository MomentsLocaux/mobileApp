import type { Mention } from '@/utils/comment-mentions';
import type {
  DiscoveryConsent,
  DiscoveryDailySummary,
  DiscoveryInsight,
  DiscoveryLocationBatch,
  DiscoveryPlace,
  DiscoveryProfile,
  DiscoveryVisit,
  EventRecommendation,
  MobilityProfile,
  RecommendationEvent,
  UserSubscription,
} from '@/types/discovery.types';
import type { EventCorrectionProposal } from '@/types/event-correction';
import type { EventDurationBucket } from '@/types/filters';
import type { EventSubmissionSource } from '@/types/event-submission';

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Omit<Profile, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Profile, 'id'>>;
      };
      events: {
        Row: Event;
        Insert: Omit<Event, 'id' | 'created_at' | 'updated_at' | 'duration_bucket'>;
        Update: Partial<Omit<Event, 'id' | 'duration_bucket'>>;
      };
      event_media: {
        Row: EventMedia;
        Insert: Omit<EventMedia, 'id' | 'created_at'>;
        Update: Partial<Omit<EventMedia, 'id'>>;
      };
      event_media_submissions: {
        Row: EventMediaSubmission;
        Insert: Omit<EventMediaSubmission, 'id' | 'created_at' | 'reviewed_at' | 'reviewed_by'>;
        Update: Partial<Omit<EventMediaSubmission, 'id'>>;
      };
      event_comments: {
        Row: EventComment;
        Insert: Omit<EventComment, 'id' | 'created_at'>;
        Update: Partial<Omit<EventComment, 'id'>>;
      };
      event_likes: {
        Row: EventLike;
        Insert: Omit<EventLike, 'created_at'>;
        Update: never;
      };
      comment_likes: {
        Row: CommentLike;
        Insert: Omit<CommentLike, 'created_at'>;
        Update: never;
      };
      event_media_submission_likes: {
        Row: EventMediaSubmissionLike;
        Insert: Omit<EventMediaSubmissionLike, 'created_at'>;
        Update: never;
      };
      event_interests: {
        Row: EventInterest;
        Insert: Omit<EventInterest, 'created_at'>;
        Update: never;
      };
      event_checkins: {
        Row: EventCheckin;
        Insert: Omit<EventCheckin, 'id' | 'created_at'>;
        Update: never;
      };
      favorites: {
        Row: Favorite;
        Insert: Omit<Favorite, 'created_at'>;
        Update: never;
      };
      wallets: {
        Row: Wallet;
        Insert: Omit<Wallet, 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Wallet, 'user_id'>>;
      };
      transactions: {
        Row: Transaction;
        Insert: Omit<Transaction, 'id' | 'created_at'>;
        Update: never;
      };
      user_xp_levels: {
        Row: UserXPLevel;
        Insert: Omit<UserXPLevel, 'created_at' | 'updated_at'>;
        Update: Partial<Omit<UserXPLevel, 'user_id'>>;
      };
      badges: {
        Row: Badge;
        Insert: Omit<Badge, 'id' | 'created_at'>;
        Update: Partial<Omit<Badge, 'id'>>;
      };
      user_badges: {
        Row: UserBadge;
        Insert: Omit<UserBadge, 'id' | 'created_at'>;
        Update: never;
      };
      missions: {
        Row: Mission;
        Insert: Omit<Mission, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Mission, 'id'>>;
      };
      user_missions: {
        Row: UserMission;
        Insert: Omit<UserMission, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<UserMission, 'id'>>;
      };
      leaderboard: {
        Row: LeaderboardEntry;
        Insert: never;
        Update: never;
      };
      user_subscriptions: {
        Row: UserSubscription;
        Insert: Omit<UserSubscription, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<UserSubscription, 'id' | 'user_id'>>;
      };
      discovery_consents: {
        Row: DiscoveryConsent;
        Insert: Omit<DiscoveryConsent, 'created_at' | 'updated_at'>;
        Update: Partial<Omit<DiscoveryConsent, 'user_id'>>;
      };
      discovery_places: {
        Row: DiscoveryPlace;
        Insert: Omit<DiscoveryPlace, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<DiscoveryPlace, 'id' | 'user_id'>>;
      };
      discovery_visits: {
        Row: DiscoveryVisit;
        Insert: Omit<DiscoveryVisit, 'id' | 'created_at'>;
        Update: Partial<Omit<DiscoveryVisit, 'id' | 'user_id'>>;
      };
      mobility_profiles: {
        Row: MobilityProfile;
        Insert: MobilityProfile;
        Update: Partial<Omit<MobilityProfile, 'user_id'>>;
      };
      discovery_profiles: {
        Row: DiscoveryProfile;
        Insert: DiscoveryProfile;
        Update: Partial<Omit<DiscoveryProfile, 'user_id'>>;
      };
      discovery_insights: {
        Row: DiscoveryInsight;
        Insert: Omit<DiscoveryInsight, 'id' | 'created_at'>;
        Update: Partial<Omit<DiscoveryInsight, 'id' | 'user_id'>>;
      };
      event_recommendations: {
        Row: EventRecommendation;
        Insert: Omit<EventRecommendation, 'id'>;
        Update: Partial<Omit<EventRecommendation, 'id' | 'user_id' | 'event_id'>>;
      };
      recommendation_events: {
        Row: RecommendationEvent;
        Insert: Omit<RecommendationEvent, 'id' | 'created_at'>;
        Update: never;
      };
      discovery_daily_summaries: {
        Row: DiscoveryDailySummary;
        Insert: Omit<DiscoveryDailySummary, 'created_at'>;
        Update: Partial<Omit<DiscoveryDailySummary, 'user_id' | 'date'>>;
      };
      discovery_location_batches: {
        Row: DiscoveryLocationBatch;
        Insert: Omit<DiscoveryLocationBatch, 'id' | 'received_at' | 'expires_at'>;
        Update: Partial<Pick<DiscoveryLocationBatch, 'processed_at'>>;
      };
      event_correction_proposals: {
        Row: EventCorrectionProposal;
        Insert: Omit<
          EventCorrectionProposal,
          'id' | 'created_at' | 'updated_at' | 'reviewed_at' | 'reviewed_by' | 'review_note'
        > & {
          id?: string;
          status?: EventCorrectionProposal['status'];
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          review_note?: string | null;
        };
        Update: Partial<
          Pick<EventCorrectionProposal, 'status' | 'review_note' | 'reviewed_by' | 'reviewed_at' | 'updated_at'>
        >;
      };
    };
  };
}

export type {
  CategoryAffinityMap,
  DiscoveryConsent,
  DiscoveryDailySummary,
  DiscoveryInsight,
  DiscoveryInsightType,
  DiscoveryLocationBatch,
  DiscoveryNotificationPreferences,
  DiscoveryPlace,
  DiscoveryPlaceType,
  DiscoveryProfile,
  DiscoveryTransportMode,
  DiscoveryVisit,
  DiscoveryVisitSource,
  EventRecommendation,
  MobilityProfile,
  PurgeDiscoveryDataResult,
  RecommendationEvent,
  RecommendationEventType,
  RecommendationType,
  SubscriptionProvider,
  SubscriptionStatus,
  TrackRecommendationEventInput,
  UpsertDiscoveryConsentInput,
  UserEntitlement,
  UserSubscription,
} from '@/types/discovery.types';

export type UserRole =
  | 'invite'
  | 'particulier'
  | 'professionnel'
  | 'institutionnel'
  | 'moderateur'
  | 'admin';
export type ProfileStatus = 'active' | 'restricted' | 'suspended' | 'banned';
export type EventCategory = string;
export type EventVisibility = 'public' | 'prive';
export type ScheduleMode = 'ponctuel' | 'recurrent' | 'permanent';
export type TransactionType = 'earn' | 'spend' | 'refund';
export type MissionStatus = 'active' | 'completed' | 'expired';
export type EventModerationStatus = 'draft' | 'pending' | 'published' | 'refused' | 'archived';

export interface Profile {
  id: string;
  email: string | null;
  display_name: string;
  avatar_url: string | null;
  cover_url?: string | null;
  bio: string | null;
  role: UserRole;
  /** ADR_007 — B2C optional creation; Professionnel treated as true in app. */
  can_create?: boolean | null;
  /** ADR_007 — B2C UI mode; Professionnel forced to create. */
  active_mode?: 'discover' | 'create' | null;
  /** ADR_007 — typology under Professionnel only. */
  pro_subtype?:
    | 'independant'
    | 'association'
    | 'lieu'
    | 'office_tourisme'
    | 'collectivite'
    | null;
  /** B2C create_why — talent | micro_vente | regulier */
  create_intent?: 'talent' | 'micro_vente' | 'regulier' | null;
  /** B2C create_themes — categories the user plans to publish */
  creator_category_slugs?: string[] | null;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
  city: string | null;
  region: string | null;
  facebook_url?: string | null;
  instagram_url?: string | null;
  tiktok_url?: string | null;
  status?: ProfileStatus | null;
  ban_until?: string | null;
  legal_accepted_at?: string | null;
  legal_policy_version?: string | null;
  /** public: anyone authenticated may DM. private: mutual follow required. */
  profile_visibility?: 'public' | 'private' | null;
}

export interface Event {
  cancelled_at?: string | null;
  id: string;
  creator_id: string;
  /** organizer_create | community_suggest — see migration 20260825_events_submission_source.sql */
  submission_source?: EventSubmissionSource;
  title: string;
  description: string;
  category: string | null;
  /** Joined `event_category` row from list/detail selects (`slug`, `icon`). */
  category_meta?: unknown;
  subcategory?: string | null;
  tags: string[];
  starts_at: string;
  ends_at: string;
  /** Generated. exceptional = 1–3 UTC days, short = 4–14, long = 15+. Null if bounds are missing or inverted. */
  duration_bucket?: EventDurationBucket | null;
  schedule_mode: string | null;
  recurrence_rule: string | null;
  latitude: number;
  longitude: number;
  location?:
    | {
        type: string;
        coordinates: [number, number]; // [lon, lat]
      }
    | string
    | null;
  address: string;
  city: string | null;
  postal_code: string | null;
  venue_name: string | null;
  visibility: EventVisibility;
  is_free: boolean;
  price: number | null;
  cover_url: string | null;
  max_participants: number | null;
  registration_required: boolean | null;
  external_url: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  qr_token?: string | null;
  qr_generated_at?: string | null;
  boosted_until?: string | null;
  early_access_until?: string | null;
  operating_hours: Json | null;
  comments_count: number;
  media_count: number;
  rating_count: number;
  rating_avg: number;
  created_at: string;
  updated_at: string;
  /** Set once when the event becomes published. Null until then. */
  published_at?: string | null;
  status: EventModerationStatus | string | null;
  refusal_reason?: string | null;
  ambiance: string | null;
}

export interface EventMedia {
  id: string;
  event_id: string;
  url: string;
  type: 'image' | 'video';
  order: number;
  created_at: string;
}

export interface EventMediaSubmission {
  id: string;
  event_id: string;
  author_id: string;
  url: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface EventComment {
  is_memory?: boolean;
  mentions?: Mention[];
  id: string;
  event_id: string;
  author_id: string;
  parent_comment_id: string | null;
  message: string;
  rating?: number | null;
  album_post_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface EventLike {
  user_id: string;
  event_id: string;
  created_at: string;
}

export interface CommentLike {
  user_id: string;
  comment_id: string;
  created_at: string;
}

export interface EventMediaSubmissionLike {
  user_id: string;
  submission_id: string;
  created_at: string;
}

export interface EventInterest {
  user_id: string;
  event_id: string;
  created_at: string;
}

export interface EventCheckin {
  id: string;
  user_id: string;
  event_id: string;
  lat: number;
  lon: number;
  validated_radius: number;
  source: string;
  created_at: string;
}

export interface Favorite {
  id: string;
  profile_id: string;
  event_id: string;
  created_at: string;
}

export interface Wallet {
  user_id: string;
  balance: number;
  total_earned: number;
  total_spent: number;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  amount: number;
  description: string;
  metadata: Json | null;
  created_at: string;
}

export interface UserXPLevel {
  user_id: string;
  xp: number;
  level: number;
  created_at: string;
  updated_at: string;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon_url: string;
  requirement: Json;
  created_at: string;
}

export interface UserBadge {
  id: string;
  user_id: string;
  badge_id: string;
  created_at: string;
}

export interface Mission {
  id: string;
  title: string;
  description: string;
  type: string;
  requirement: Json;
  reward_xp: number;
  reward_lumo: number;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserMission {
  id: string;
  user_id: string;
  mission_id: string;
  status: MissionStatus;
  progress: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeaderboardEntry {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  xp: number;
  level: number;
  rank: number;
}

export interface EventWithCreator extends Event {
  creator: Profile;
  media: EventMedia[];
  likes_count: number;
  interests_count: number;
  checkins_count: number;
  is_liked?: boolean;
  is_interested?: boolean;
  is_favorited?: boolean;
}

export interface CommentWithAuthor extends EventComment {
  author: Profile;
}
