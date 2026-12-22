export type AuthRedirectParams = {
  code?: string;
  access_token?: string;
  refresh_token?: string;
  type?: string;
  error?: string;
};

/** A fragment (even an empty "#") must not hide a PKCE code in the query. */
export function parseAuthRedirectUrl(url: string): AuthRedirectParams {
  const [base, fragment] = url.split('#', 2);
  const query = new URLSearchParams(base.includes('?') ? base.slice(base.indexOf('?') + 1) : '');
  const hash = new URLSearchParams(fragment ?? '');
  const error = query.get('error_description') || hash.get('error_description')
    || query.get('error') || hash.get('error');
  if (error) return { error };

  const type = query.get('type') || hash.get('type') || undefined;
  const code = query.get('code') || hash.get('code');
  if (code) return { code, type };

  // Keep the legacy token pair together in its original URL component.
  const source = hash.has('access_token') || hash.has('refresh_token') ? hash : query;
  return {
    access_token: source.get('access_token') ?? undefined,
    refresh_token: source.get('refresh_token') ?? undefined,
    type,
  };
}
