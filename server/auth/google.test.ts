import assert from 'node:assert/strict';
import test from 'node:test';
import type { AuthConfig } from './config.ts';
import { createCodeChallenge, createGoogleAuthorizationUrl, exchangeGoogleCode, fetchGoogleIdentity } from './google.ts';

const config: AuthConfig = {
  databaseUrl: 'postgres://test',
  googleClientId: 'client-id',
  googleClientSecret: 'client-secret',
  googleRedirectUri: 'http://localhost:3000/auth/google/callback',
  googleTokenUrl: 'https://google.test/token',
  googleUserInfoUrl: 'https://google.test/userinfo',
  appUrl: 'http://localhost:5173',
  cookieSecure: false,
  sessionTtlMs: 1000
};

test('builds the Google authorization URL with PKCE and state', () => {
  const challenge = createCodeChallenge('verifier');
  const url = new URL(createGoogleAuthorizationUrl(config, 'state-123', challenge));
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('client_id'), 'client-id');
  assert.equal(url.searchParams.get('redirect_uri'), config.googleRedirectUri);
  assert.equal(url.searchParams.get('state'), 'state-123');
  assert.equal(url.searchParams.get('code_challenge'), challenge);
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.match(url.searchParams.get('scope') ?? '', /openid/);
});

test('exchanges the code and reads the Google identity', async () => {
  const requests: string[] = [];
  const fetchImpl = async (input: string | URL | Request) => {
    const url = String(input);
    requests.push(url);
    if (url === config.googleTokenUrl) {
      return new Response(JSON.stringify({ access_token: 'access-token' }), { status: 200 });
    }
    return new Response(JSON.stringify({
      sub: 'google-123',
      email: 'ana@example.com',
      email_verified: true,
      name: 'Ana',
      picture: 'https://example.com/ana.png'
    }), { status: 200 });
  };

  const token = await exchangeGoogleCode(config, 'code', 'verifier', fetchImpl as typeof fetch);
  assert.equal(token, 'access-token');
  const identity = await fetchGoogleIdentity(config, token, fetchImpl as typeof fetch);
  assert.deepEqual(identity, {
    googleSub: 'google-123',
    email: 'ana@example.com',
    name: 'Ana',
    avatarUrl: 'https://example.com/ana.png'
  });
  assert.deepEqual(requests, [config.googleTokenUrl, config.googleUserInfoUrl]);
});

test('rejects an unverified Google email', async () => {
  const fetchImpl = async () => new Response(JSON.stringify({
    sub: 'google-123',
    email: 'ana@example.com',
    email_verified: false
  }), { status: 200 });
  await assert.rejects(
    fetchGoogleIdentity(config, 'token', fetchImpl as typeof fetch),
    /e-mail verificado/
  );
});

test('rejects a token exchange without access token', async () => {
  const fetchImpl = async () => new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400 });
  await assert.rejects(
    exchangeGoogleCode(config, 'code', 'verifier', fetchImpl as typeof fetch),
    /invalid_grant/
  );
});
