import assert from 'node:assert/strict';
import test from 'node:test';
import Fastify from 'fastify';
import type { AuthConfig, AuthUser } from './config.ts';
import { hashToken, parseCookies } from './cookies.ts';
import { registerAuthRoutes } from './routes.ts';
import type { AuthStore, GoogleIdentity } from './store.ts';

const config: AuthConfig = {
  databaseUrl: 'postgres://test',
  googleClientId: 'client-id',
  googleClientSecret: 'client-secret',
  googleRedirectUri: 'http://localhost:3000/auth/google/callback',
  googleTokenUrl: 'https://google.test/token',
  googleUserInfoUrl: 'https://google.test/userinfo',
  appUrl: 'http://app.test',
  cookieSecure: false,
  sessionTtlMs: 60 * 60 * 1000
};

class FakeStore implements AuthStore {
  user: AuthUser | null = null;
  sessions = new Map<string, { userId: string; expiresAt: number }>();

  async init(): Promise<void> {}
  async close(): Promise<void> {}

  async upsertGoogleUser(identity: GoogleIdentity): Promise<AuthUser> {
    this.user = {
      id: 'user-1',
      email: identity.email,
      name: identity.name,
      avatarUrl: identity.avatarUrl
    };
    return this.user;
  }

  async createSession(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    this.sessions.set(tokenHash, { userId, expiresAt: expiresAt.getTime() });
  }

  async findUserBySession(tokenHash: string): Promise<AuthUser | null> {
    const session = this.sessions.get(tokenHash);
    return session && session.expiresAt > Date.now() ? this.user : null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    this.sessions.delete(tokenHash);
  }
}

function cookiesFrom(response: Awaited<ReturnType<ReturnType<typeof Fastify>['inject']>>): Record<string, string> {
  const raw = response.headers['set-cookie'];
  const headers = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const pairs = headers.map((header) => header.split(';')[0]);
  return parseCookies(pairs.join('; '));
}

function buildApp(store: FakeStore) {
  const app = Fastify({ logger: false });
  const fetchImpl = async (input: string | URL | Request) => {
    if (String(input) === config.googleTokenUrl) {
      return new Response(JSON.stringify({ access_token: 'access-token' }), { status: 200 });
    }
    return new Response(JSON.stringify({
      sub: 'google-1',
      email: 'ana@example.com',
      email_verified: true,
      name: 'Ana',
      picture: 'https://example.com/ana.png'
    }), { status: 200 });
  };
  registerAuthRoutes(app, { config, store, logger: app.log, fetchImpl: fetchImpl as typeof fetch });
  return app;
}

test('completes the Google OAuth callback and creates a session', async () => {
  const store = new FakeStore();
  const app = buildApp(store);
  try {
    const start = await app.inject({ method: 'GET', url: '/auth/google?returnTo=%2Froom%3Fcode%3DABC' });
    assert.equal(start.statusCode, 302);
    assert.match(String(start.headers.location), /^https:\/\/accounts\.google\.com/);
    const state = new URL(String(start.headers.location)).searchParams.get('state');
    assert.ok(state);
    const tempCookies = cookiesFrom(start);
    assert.ok(tempCookies.quiz_oauth_state);
    assert.equal(tempCookies.quiz_oauth_return, '/room?code=ABC');

    const cookieHeader = `quiz_oauth_state=${tempCookies.quiz_oauth_state}; quiz_oauth_verifier=${tempCookies.quiz_oauth_verifier}; quiz_oauth_return=${tempCookies.quiz_oauth_return}`;
    const callback = await app.inject({
      method: 'GET',
      url: `/auth/google/callback?code=code-1&state=${encodeURIComponent(state)}`,
      headers: { cookie: cookieHeader }
    });
    assert.equal(callback.statusCode, 302);
    assert.equal(callback.headers.location, 'http://app.test/room?code=ABC');
    const sessionCookies = cookiesFrom(callback);
    assert.ok(sessionCookies.quiz_session);
    assert.equal(store.sessions.size, 1);
    assert.ok(store.sessions.has(hashToken(sessionCookies.quiz_session)));

    const me = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie: `quiz_session=${sessionCookies.quiz_session}` }
    });
    assert.equal(me.statusCode, 200);
    assert.equal(me.json().user.email, 'ana@example.com');

    const logout = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie: `quiz_session=${sessionCookies.quiz_session}` }
    });
    assert.equal(logout.statusCode, 204);
    assert.equal(store.sessions.size, 0);
  } finally {
    await app.close();
  }
});

test('rejects a callback with an invalid OAuth state', async () => {
  const store = new FakeStore();
  const app = buildApp(store);
  try {
    const response = await app.inject({
      method: 'GET',
      url: '/auth/google/callback?code=code-1&state=wrong',
      headers: { cookie: 'quiz_oauth_state=expected; quiz_oauth_verifier=verifier; quiz_oauth_return=%2F' }
    });
    assert.equal(response.statusCode, 302);
    assert.equal(response.headers.location, 'http://app.test/?authError=state');
    assert.equal(store.sessions.size, 0);
  } finally {
    await app.close();
  }
});

test('reports disabled auth when configuration is missing', async () => {
  const app = Fastify({ logger: false });
  registerAuthRoutes(app, { config: null, store: null, logger: app.log });
  try {
    const configResponse = await app.inject({ method: 'GET', url: '/api/auth/config' });
    assert.deepEqual(configResponse.json(), { enabled: false });
    const me = await app.inject({ method: 'GET', url: '/api/auth/me' });
    assert.deepEqual(me.json(), { user: null });
    const start = await app.inject({ method: 'GET', url: '/auth/google' });
    assert.equal(start.statusCode, 503);
  } finally {
    await app.close();
  }
});
