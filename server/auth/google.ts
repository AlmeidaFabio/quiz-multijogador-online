import { createHash } from 'node:crypto';
import type { AuthConfig } from './config.ts';
import { randomToken } from './cookies.ts';
import type { GoogleIdentity } from './store.ts';

type FetchLike = typeof fetch;

export function createCodeVerifier(): string {
  return randomToken(32);
}

export function createCodeChallenge(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}

export function createGoogleAuthorizationUrl(config: AuthConfig, state: string, codeChallenge: string): string {
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', config.googleClientId);
  url.searchParams.set('redirect_uri', config.googleRedirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge', codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('prompt', 'select_account');
  return url.toString();
}

export async function exchangeGoogleCode(
  config: AuthConfig,
  code: string,
  codeVerifier: string,
  fetchImpl: FetchLike = fetch
): Promise<string> {
  const response = await fetchImpl(config.googleTokenUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: config.googleClientId,
      client_secret: config.googleClientSecret,
      redirect_uri: config.googleRedirectUri,
      grant_type: 'authorization_code',
      code_verifier: codeVerifier
    })
  });

  const payload = await response.json() as { access_token?: string; error?: string; error_description?: string };
  if (!response.ok || !payload.access_token) {
    throw new Error(payload.error_description ?? payload.error ?? 'Falha ao trocar o código do Google.');
  }
  return payload.access_token;
}

export async function fetchGoogleIdentity(
  config: AuthConfig,
  accessToken: string,
  fetchImpl: FetchLike = fetch
): Promise<GoogleIdentity> {
  const response = await fetchImpl(config.googleUserInfoUrl, {
    headers: { authorization: `Bearer ${accessToken}` }
  });
  const payload = await response.json() as {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };
  if (!response.ok || !payload.sub || !payload.email) {
    throw new Error('Não foi possível obter os dados da conta Google.');
  }
  if (payload.email_verified === false) {
    throw new Error('A conta Google precisa ter o e-mail verificado.');
  }
  return {
    googleSub: payload.sub,
    email: payload.email,
    name: payload.name?.trim() || payload.email.split('@')[0],
    avatarUrl: payload.picture ?? null
  };
}
