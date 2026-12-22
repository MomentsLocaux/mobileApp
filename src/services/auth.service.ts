import type { Session, User } from '@supabase/supabase-js';
import type { Profile } from '../types/database';
import { dataProvider } from '@/data-provider';
import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';
import { supabase } from '@/lib/supabase/client';
import { useAuthStore } from '@/store/authStore';
import { LEGAL_POLICY_VERSION } from '@/constants/legal';
import { shouldWriteLegalAcceptance } from '@/utils/legal-acceptance';
import { WEBSITE_RESET_PASSWORD_URL } from '@/constants/website';
import {
  signInWithApple,
  signInWithOAuthProvider,
  type SocialProvider,
} from '@/services/oauth.service';
import { isRevokedRefreshToken } from '@/utils/auth-session-errors';
import { localizeSignInError } from '@/utils/auth-error-message';
import { suspendNotificationRouting } from '@/services/notification-intent';

export type AuthErrorCode = 'email_already_registered';

export interface AuthResponse {
  success: boolean;
  error?: string;
  errorCode?: AuthErrorCode;
  session?: Session | null;
  user?: User | null;
  profile?: Profile | null;
}

export const EMAIL_ALREADY_REGISTERED_MESSAGE =
  'Un compte existe déjà avec cet email. Connectez-vous ou réinitialisez votre mot de passe.';

const alreadyRegisteredResponse = (): AuthResponse => ({
  success: false,
  error: EMAIL_ALREADY_REGISTERED_MESSAGE,
  errorCode: 'email_already_registered',
});

/** Confirm-email projects return a fake user with an empty identities list. */
function isObfuscatedExistingUser(user: User | null | undefined): boolean {
  const identities = user?.identities;
  return Array.isArray(identities) && identities.length === 0;
}

function isAlreadyRegisteredError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const message = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
  return (
    code === 'user_already_exists' ||
    message.includes('already registered') ||
    message.includes('already been registered') ||
    message.includes('user already exists') ||
    message.includes('email address is already')
  );
}

const LOGOUT_BLOCK_KEY = 'auth_logout_blocked';
const LEGACY_SESSION_KEY = 'supabase_session';
const SESSION_ACCESS_KEY = 'supabase_session_access_token';
const SESSION_REFRESH_KEY = 'supabase_session_refresh_token';

/**
 * Auth tokens are Keychain items. AFTER_FIRST_UNLOCK lets a notification tap
 * restore the session as the app wakes, including before the first UI paint.
 * THIS_DEVICE_ONLY keeps the session off an iCloud backup of another phone.
 */
const SESSION_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export class AuthService {
  private static profileRequests = new Map<string, Promise<Profile | null>>();
  private static explicitSignInInProgress = false;
  /** Forget-device / account deletion: ignore a refresh that finishes afterwards. */
  private static persistSuspended = false;
  private static persistGeneration = 0;

  private static logPerf(step: string, startedAt: number) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.info(`[AuthPerf] ${step}: ${Date.now() - startedAt}ms`);
    }
  }

  private static attachEmail(profile: Profile | null, userEmail?: string | null): Profile | null {
    if (!profile) return null;
    if (profile.email) return profile;
    if (!userEmail) return profile;
    return { ...profile, email: userEmail };
  }

  private static async saveSession(session: Session | null) {
    if (this.persistSuspended) return;
    const generation = this.persistGeneration;
    if (!session?.refresh_token || !session.access_token) {
      if (generation !== this.persistGeneration || this.persistSuspended) return;
      await Promise.all([
        SecureStore.deleteItemAsync(LEGACY_SESSION_KEY),
        SecureStore.deleteItemAsync(SESSION_ACCESS_KEY),
        SecureStore.deleteItemAsync(SESSION_REFRESH_KEY),
      ]);
      return;
    }
    if (generation !== this.persistGeneration || this.persistSuspended) return;
    // Store tokens separately to avoid SecureStore value-size warnings on a single payload.
    await Promise.all([
      SecureStore.setItemAsync(SESSION_ACCESS_KEY, session.access_token, SESSION_STORE_OPTIONS),
      SecureStore.setItemAsync(SESSION_REFRESH_KEY, session.refresh_token, SESSION_STORE_OPTIONS),
      SecureStore.deleteItemAsync(LEGACY_SESSION_KEY),
    ]);
    if (generation !== this.persistGeneration || this.persistSuspended) {
      await this.clearSavedSession();
    }
  }

  /**
   * Starts non-blocking work that is useful after authentication but must not
   * keep the user on the login screen once Supabase returned a valid session.
   */
  private static startPostSignInHydration(session: Session, user: User, startedAt: number) {
    this.persistSuspended = false;
    void Promise.all([
      this.getProfileForUser(user),
      this.clearAutoRestoreBlock(),
      this.saveSession(session),
    ])
      .then(() => {
        this.logPerf('post-sign-in hydration', startedAt);
      })
      .catch((error) => {
        console.error('Post-sign-in hydration failed:', error);
      })
      .finally(() => {
        this.explicitSignInInProgress = false;
      });
  }

  static async clearSavedSession() {
    await Promise.all([
      SecureStore.deleteItemAsync(LEGACY_SESSION_KEY),
      SecureStore.deleteItemAsync(SESSION_ACCESS_KEY),
      SecureStore.deleteItemAsync(SESSION_REFRESH_KEY),
    ]);
  }

  private static async blockAutoRestore() {
    await SecureStore.setItemAsync(LOGOUT_BLOCK_KEY, '1');
  }

  static async clearAutoRestoreBlock() {
    this.persistSuspended = false;
    await SecureStore.deleteItemAsync(LOGOUT_BLOCK_KEY);
  }

  static async isAutoRestoreBlocked(): Promise<boolean> {
    const flag = await SecureStore.getItemAsync(LOGOUT_BLOCK_KEY);
    return !!flag;
  }

  static async hasSavedSession(): Promise<boolean> {
    return Boolean(await this.readStoredTokens());
  }

  private static sessionRepair: Promise<Session | null> | null = null;

  /**
   * The UI can still hold a profile after the in-memory Supabase client lost its JWT
   * (reload of the client module). Put the SecureStore session back before private calls,
   * otherwise PostgREST runs them as `anon` and returns 42501.
   * Cold start restores from the Keychain before this runs. This only repairs a
   * client that lost its JWT while the store still has a user.
   */
  static ensureClientSession(): Promise<Session | null> {
    if (!this.sessionRepair) {
      this.sessionRepair = this.ensureClientSessionOnce().finally(() => {
        this.sessionRepair = null;
      });
    }
    return this.sessionRepair;
  }

  private static async ensureClientSessionOnce(): Promise<Session | null> {
    const current = await this.getCurrentSession();
    if (current?.access_token) return current;

    const state = useAuthStore.getState();
    if (!state.user && !state.profile && !state.session) return null;
    if (await this.isAutoRestoreBlocked()) {
      suspendNotificationRouting();
      useAuthStore.getState().reset();
      return null;
    }

    const restored = await this.restoreStoredSessionQuietly();
    if (restored) return restored;

    useAuthStore.getState().reset();
    suspendNotificationRouting();
    return null;
  }

  private static async readStoredTokens(): Promise<{ access_token: string; refresh_token: string } | null> {
    const [accessToken, refreshToken, legacy] = await Promise.all([
      SecureStore.getItemAsync(SESSION_ACCESS_KEY),
      SecureStore.getItemAsync(SESSION_REFRESH_KEY),
      SecureStore.getItemAsync(LEGACY_SESSION_KEY),
    ]);

    if (accessToken && refreshToken) {
      return { access_token: accessToken, refresh_token: refreshToken };
    }
    if (!legacy) return null;

    try {
      const parsed = JSON.parse(legacy) as { refresh_token?: string; access_token?: string };
      if (!parsed?.refresh_token || !parsed?.access_token) return null;
      await Promise.all([
        SecureStore.setItemAsync(SESSION_ACCESS_KEY, parsed.access_token, SESSION_STORE_OPTIONS),
        SecureStore.setItemAsync(SESSION_REFRESH_KEY, parsed.refresh_token, SESSION_STORE_OPTIONS),
        SecureStore.deleteItemAsync(LEGACY_SESSION_KEY),
      ]);
      return { access_token: parsed.access_token, refresh_token: parsed.refresh_token };
    } catch {
      await SecureStore.deleteItemAsync(LEGACY_SESSION_KEY);
      return null;
    }
  }

  /**
   * Puts the Keychain session back into the in-memory Supabase client.
   * No-op after « Garder cet appareil » : that choice still asks for Face ID.
   */
  static async restorePersistedSession(): Promise<Session | null> {
    if (this.persistSuspended) return null;
    if (await this.isAutoRestoreBlocked()) return null;
    return this.restoreStoredSessionQuietly();
  }

  private static async restoreStoredSessionQuietly(): Promise<Session | null> {
    if (this.persistSuspended) return null;
    const saved = await this.readStoredTokens();
    if (!saved) return null;
    try {
      const { data, error } = await supabase.auth.setSession({
        refresh_token: saved.refresh_token,
        access_token: saved.access_token,
      });
      if (error || !data.session) {
        if (isRevokedRefreshToken(error)) {
          await this.clearSavedSession();
        }
        return null;
      }
      // Refresh-token rotation invalidates the previous Keychain copy.
      await this.saveSession(data.session);
      return data.session;
    } catch (error) {
      console.warn('[auth] stored session restore failed', error);
      return null;
    }
  }

  static async restoreSessionWithBiometrics(): Promise<AuthResponse & { biometricUsed?: boolean }> {
    const saved = await this.readStoredTokens();

    if (!saved) {
      return { success: false, error: 'No saved session' };
    }

    const hardware = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    if (!hardware || !enrolled) {
      return { success: false, error: 'Biometric not available' };
    }

    const auth = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Déverrouiller avec Face ID / Touch ID',
      cancelLabel: 'Annuler',
      fallbackLabel: 'Code',
    });
    if (!auth.success) {
      return { success: false, error: 'Biometric auth cancelled' };
    }

    await this.clearAutoRestoreBlock();
    const { data, error } = await supabase.auth.setSession({
      refresh_token: saved.refresh_token,
      access_token: saved.access_token,
    });
    if (error || !data.session) {
      if (isRevokedRefreshToken(error)) {
        await this.clearSavedSession();
      }
      return { success: false, error: error?.message || 'Session invalide' };
    }

    const session = data.session;
    const user = session?.user ?? (await dataProvider.getUser());
    if (!session || !user) {
      return { success: false, error: 'Session invalide' };
    }
    this.startPostSignInHydration(session, user, Date.now());
    return {
      success: true,
      session,
      user,
      profile: null,
      biometricUsed: true,
    };
  }

  static async ensureProfile(userId: string, email: string): Promise<Profile | null> {
    try {
      const profile = await dataProvider.ensureProfile(userId, email);
      return this.attachEmail(profile, email);
    } catch (error) {
      console.error('Unexpected error in ensureProfile:', error);
      return null;
    }
  }

  /** Coalesces profile hydration triggered by sign-in, auth events and app bootstrap. */
  static async getProfileForUser(user: User): Promise<Profile | null> {
    const existingRequest = this.profileRequests.get(user.id);
    if (existingRequest) return existingRequest;

    const request = (async () => {
      const rawProfile =
        (await dataProvider.getProfile(user.id)) ||
        (await this.ensureProfile(user.id, user.email || ''));
      const profile = this.attachEmail(rawProfile, user.email);
      await this.persistLegalAcceptanceFromMetadata(user, profile);
      return this.attachEmail(
        (await dataProvider.getProfile(user.id)) || profile,
        user.email,
      );
    })().finally(() => {
      this.profileRequests.delete(user.id);
    });

    this.profileRequests.set(user.id, request);
    return request;
  }

  static async recordLegalAcceptance(userId: string): Promise<boolean> {
    try {
      const profile = await dataProvider.getProfile(userId);
      if (!shouldWriteLegalAcceptance(profile, LEGAL_POLICY_VERSION)) return true;
      await dataProvider.updateProfile(userId, {
        legal_accepted_at: new Date().toISOString(),
        legal_policy_version: LEGAL_POLICY_VERSION,
      });
      return true;
    } catch (error) {
      console.warn('[legal] persist acceptance skipped (migration pending?)', error);
      return false;
    }
  }

  private static async persistLegalAcceptanceFromMetadata(
    user: User,
    profile: Profile | null,
  ): Promise<void> {
    const meta = user.user_metadata ?? {};
    const acceptedAt = typeof meta.legal_accepted_at === 'string' ? meta.legal_accepted_at : null;
    const version = typeof meta.legal_policy_version === 'string' ? meta.legal_policy_version : null;
    if (!acceptedAt || !version) return;
    if (!shouldWriteLegalAcceptance(profile, version)) return;
    try {
      await dataProvider.updateProfile(user.id, {
        legal_accepted_at: acceptedAt,
        legal_policy_version: version,
      });
    } catch (error) {
      console.warn('[legal] persist acceptance from metadata skipped', error);
    }
  }

  static async signUp(email: string, password: string): Promise<AuthResponse> {
    const normalizedEmail = email.trim().toLowerCase();
    const acceptedAt = new Date().toISOString();
    try {
      const { session, user } = await dataProvider.signUp(normalizedEmail, password, {
        data: {
          legal_accepted_at: acceptedAt,
          legal_policy_version: LEGAL_POLICY_VERSION,
        },
      });
      if (isObfuscatedExistingUser(user)) {
        await this.clearSavedSession();
        return alreadyRegisteredResponse();
      }
      if (!user) return { success: false, error: 'No user returned' };

      // Si confirmation email activée, session peut être nulle => on attendra le prochain sign-in pour créer le profil
      if (!session) {
        await this.clearSavedSession();
        return { success: true, session, user, profile: null };
      }

      const profile = await this.ensureProfile(user.id, normalizedEmail);
      await this.recordLegalAcceptance(user.id);
      await this.clearAutoRestoreBlock();
      await this.saveSession(session);
      return { success: true, session, user, profile };
    } catch (error) {
      if (isAlreadyRegisteredError(error)) {
        return alreadyRegisteredResponse();
      }
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /** Returns as soon as OAuth yielded a session; profile/persistence continue off-screen. */
  static async finalizeOAuthSession(session: Session): Promise<AuthResponse> {
    const user = session.user;
    if (!user) return { success: false, error: 'No user returned' };

    this.startPostSignInHydration(session, user, Date.now());
    return { success: true, session, user, profile: null };
  }

  static async signInWithProvider(provider: SocialProvider): Promise<AuthResponse> {
    const startedAt = Date.now();
    this.explicitSignInInProgress = true;
    try {
      const session =
        provider === 'apple'
          ? await signInWithApple()
          : await signInWithOAuthProvider(provider);
      const response = await this.finalizeOAuthSession(session);
      this.logPerf(`signInWithProvider:${provider}:session-ready`, startedAt);
      if (!response.success) {
        this.explicitSignInInProgress = false;
      }
      return response;
    } catch (error) {
      this.explicitSignInInProgress = false;
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Connexion impossible',
      };
    }
  }

  static async signIn(email: string, password: string): Promise<AuthResponse> {
    const startedAt = Date.now();
    this.explicitSignInInProgress = true;
    try {
      const tokenStartedAt = Date.now();
      const { session, user } = await dataProvider.signIn(email, password);
      this.logPerf('signInWithPassword', tokenStartedAt);
      if (!session || !user) {
        this.explicitSignInInProgress = false;
        return { success: false, error: 'No session returned' };
      }
      this.startPostSignInHydration(session, user, Date.now());
      this.logPerf('signIn:session-ready', startedAt);
      return { success: true, session, user, profile: null };
    } catch (error) {
      this.explicitSignInInProgress = false;
      return {
        success: false,
        error: localizeSignInError(error, 'Email ou mot de passe incorrect'),
      };
    }
  }

  static async signOut(): Promise<AuthResponse> {
    try {
      // Soft sign-out (SCRUM-71 « Garder cet appareil ») : on ne révoque pas
      // la session côté Supabase pour conserver le refresh token et permettre
      // une reconnexion biométrique. Ne pas appeler sans choix utilisateur.
      await this.blockAutoRestore();
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  static async fullSignOut(): Promise<AuthResponse> {
    try {
      // SCRUM-71 « Oublier cet appareil » : purge locale + révocation session.
      this.persistSuspended = true;
      this.persistGeneration += 1;
      await Promise.all([
        this.clearSavedSession(),
        this.blockAutoRestore(),
        supabase.auth.signOut().catch(() => undefined),
      ]);
      const { useLumiaChatStore } = await import('../store/lumiaChatStore.js');
      useLumiaChatStore.getState().clearConversation();
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  static async requestAccountDeletion(): Promise<AuthResponse> {
    try {
      const { data, error } = await supabase.functions.invoke('delete-account', {
        body: {},
      });

      if (error) {
        let message = error.message;
        const context = (error as any)?.context;
        if (context && typeof context.json === 'function') {
          try {
            const body = await context.json();
            if (body && typeof body.message === 'string') {
              message = body.message;
            }
          } catch {
            // Keep the Supabase Functions error message.
          }
        }
        return { success: false, error: message };
      }

      if (data && typeof data === 'object' && data.success === false) {
        return {
          success: false,
          error: typeof data.message === 'string' ? data.message : 'Suppression impossible',
        };
      }

      this.persistSuspended = true;
      this.persistGeneration += 1;
      await Promise.all([
        this.clearSavedSession(),
        this.blockAutoRestore(),
        supabase.auth.signOut().catch(() => undefined),
      ]);

      const { useLumiaChatStore } = await import('../store/lumiaChatStore.js');
      useLumiaChatStore.getState().clearConversation();

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  static async getCurrentSession(): Promise<Session | null> {
    try {
      return dataProvider.getSession();
    } catch {
      return null;
    }
  }

  static async getCurrentUser(): Promise<User | null> {
    try {
      return dataProvider.getUser();
    } catch {
      return null;
    }
  }

  static async getCurrentProfile(): Promise<Profile | null> {
    try {
      const session = await this.getCurrentSession();
      const user = session?.user ?? (await this.getCurrentUser());
      if (!user) return null;
      return this.getProfileForUser(user);
    } catch {
      return null;
    }
  }

  /** Sends a password-recovery email (redirect opens the website fallback, then the app). */
  static async requestPasswordReset(email: string): Promise<AuthResponse> {
    try {
      const redirectTo = WEBSITE_RESET_PASSWORD_URL;
      await dataProvider.requestPasswordReset(email.trim(), redirectTo);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Impossible d’envoyer l’email',
      };
    }
  }

  /** Sets a new password while a recovery (or authenticated) session is active. */
  static async updatePassword(password: string): Promise<AuthResponse> {
    try {
      await dataProvider.updatePassword(password);
      const session = await dataProvider.getSession();
      const user = session?.user ?? (await dataProvider.getUser());
      if (session) {
        await this.clearAutoRestoreBlock();
        await this.saveSession(session);
      }
      return { success: true, session, user };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Impossible de mettre à jour le mot de passe',
      };
    }
  }

  static onAuthStateChange(callback: (session: Session | null, profile: Profile | null) => void) {
    const sub = dataProvider.onAuthStateChange((session) => {
      if (!session?.user) {
        callback(null, null);
        return;
      }

      // Supabase warns against awaiting another client call inside the auth
      // callback. Defer all asynchronous work until the callback has returned.
      const belongsToExplicitSignIn = this.explicitSignInInProgress;
      setTimeout(() => {
        void (async () => {
          // Keep the Keychain copy aligned with refresh-token rotation.
          if (!this.persistSuspended) {
            await this.saveSession(session);
          }

          const blocked = !belongsToExplicitSignIn && (await this.isAutoRestoreBlocked());
          if (blocked) {
            callback(null, null);
            return;
          }

          callback(session, null);
          const profile = await this.getProfileForUser(session.user);
          callback(session, profile);
        })().catch((error) => {
          console.error('Deferred auth profile hydration failed:', error);
        });
      }, 0);
    });
    return { data: { subscription: sub } } as any;
  }
}
