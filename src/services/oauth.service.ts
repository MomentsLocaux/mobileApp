import { parseAuthRedirectUrl, type AuthRedirectParams } from '@/utils/auth-redirect';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase/client';

export type SocialProvider = 'google' | 'apple' | 'facebook';

WebBrowser.maybeCompleteAuthSession();

export function getAuthRedirectUri(path: 'auth/callback' | 'auth/reset-password' = 'auth/callback'): string {
  return Linking.createURL(path);
}

function getRedirectUri(): string {
  return getAuthRedirectUri('auth/callback');
}

export { parseAuthRedirectUrl, type AuthRedirectParams } from '@/utils/auth-redirect';

function logOAuthDev(step: string, details: Record<string, unknown> = {}) {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.info(`[OAuth] ${step}`, details);
  }
}

/** Safe Metro diagnostics: path and param names only, never codes or tokens. */
function describeAuthRedirectUrl(url: string) {
  const hashIndex = url.indexOf('#');
  const beforeHash = hashIndex >= 0 ? url.slice(0, hashIndex) : url;
  const hash = hashIndex >= 0 ? url.slice(hashIndex + 1) : '';
  const queryIndex = beforeHash.indexOf('?');
  const path = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash;
  const query = queryIndex >= 0 ? beforeHash.slice(queryIndex + 1) : '';

  return {
    path,
    hasQuery: query.length > 0,
    hasHash: hashIndex >= 0,
    hasQueryCode: new URLSearchParams(query).has('code'),
    hasHashCode: new URLSearchParams(hash).has('code'),
  };
}

function describeAuthRedirectParams(params: AuthRedirectParams) {
  return {
    hasCode: Boolean(params.code),
    hasAccessToken: Boolean(params.access_token),
    hasRefreshToken: Boolean(params.refresh_token),
    hasError: Boolean(params.error),
    type: params.type ?? null,
  };
}

export async function establishSessionFromRedirect(url: string) {
  logOAuthDev('redirect received', describeAuthRedirectUrl(url));
  const params = parseAuthRedirectUrl(url);
  if (params.error) {
    logOAuthDev('redirect error');
    throw new Error(params.error);
  }

  if (params.code) {
    logOAuthDev('exchanging PKCE code');
    const { data, error } = await supabase.auth.exchangeCodeForSession(params.code);
    if (error) {
      logOAuthDev('PKCE exchange failed', { name: error.name });
      throw error;
    }
    if (!data.session) throw new Error('Session introuvable après connexion');
    const redirectType = (data as { redirectType?: string | null }).redirectType;
    const type =
      params.type ?? (redirectType === 'PASSWORD_RECOVERY' ? 'recovery' : undefined);
    logOAuthDev('PKCE exchange succeeded', { type: type ?? null });
    return { session: data.session, type };
  }

  if (params.access_token && params.refresh_token) {
    logOAuthDev('setting session from tokens');
    const { data, error } = await supabase.auth.setSession({
      access_token: params.access_token,
      refresh_token: params.refresh_token,
    });
    if (error) {
      logOAuthDev('setSession failed', { name: error.name });
      throw error;
    }
    if (!data.session) throw new Error('Session introuvable après connexion');
    return { session: data.session, type: params.type };
  }

  logOAuthDev('Réponse OAuth invalide', {
    ...describeAuthRedirectUrl(url),
    parsed: describeAuthRedirectParams(params),
  });
  throw new Error('Réponse OAuth invalide');
}

type BrowserOAuthProvider = 'google' | 'facebook' | 'apple';

async function signInWithBrowserOAuth(provider: BrowserOAuthProvider) {
  const redirectTo = getRedirectUri();
  logOAuthDev('start', { provider, redirectTo });

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });
  if (error) {
    logOAuthDev('signInWithOAuth failed', { provider, name: error.name });
    throw error;
  }
  if (!data.url) throw new Error('URL OAuth indisponible');

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  logOAuthDev('browser closed', {
    provider,
    resultType: result.type,
    hasUrl: result.type === 'success' && Boolean(result.url),
  });
  if (result.type === 'cancel' || result.type === 'dismiss') {
    throw new Error('Connexion annulée');
  }
  if (result.type !== 'success') {
    throw new Error('Connexion impossible');
  }

  const { session } = await establishSessionFromRedirect(result.url);
  return session;
}

/** Google / Facebook via Supabase OAuth + in-app browser (PKCE). */
export async function signInWithOAuthProvider(provider: Exclude<SocialProvider, 'apple'>) {
  return signInWithBrowserOAuth(provider);
}

/** Apple Sign In (native on iOS, OAuth fallback elsewhere). */
export async function signInWithApple() {
  if (Platform.OS === 'ios') {
    const AppleAuthentication = await import('expo-apple-authentication');
    const available = await AppleAuthentication.isAvailableAsync();
    if (available) {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!credential.identityToken) throw new Error('Jeton Apple manquant');

      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken,
      });
      if (error) throw error;
      if (!data.session) throw new Error('Session introuvable après connexion Apple');
      return data.session;
    }
  }

  return signInWithBrowserOAuth('apple');
}

/** Handles a cold-start / deep-link redirect (auth/callback or password recovery). */
export async function completeOAuthFromUrl(url: string) {
  const { session } = await establishSessionFromRedirect(url);
  return session;
}

export async function completeAuthRedirectFromUrl(url: string) {
  return establishSessionFromRedirect(url);
}
