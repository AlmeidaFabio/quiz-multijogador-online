import assert from 'node:assert/strict';
import test from 'node:test';
import type { AuthConfig } from './config.ts';
import { hashToken, normalizeReturnTo, parseCookies, sessionCookie, tempCookie } from './cookies.ts';

const config: AuthConfig = {
  databaseUrl: 'postgres://test',
  googleClientId: 'client',
  googleClientSecret: 'secret',
  googleRedirectUri: 'http://localhost:3000/auth/google/callback',
  googleTokenUrl: 'https://example.com/token',
  googleUserInfoUrl: 'https://example.com/userinfo',
  appUrl: 'https://quiz.example.com',
  cookieSecure: true,
  sessionTtlMs: 1000 * 60 * 60
};

test('parses request cookies and hashes session tokens', () => {
  assert.deepEqual(parseCookies('quiz_session=abc; theme=neon'), { quiz_session: 'abc', theme: 'neon' });
  assert.deepEqual(parseCookies(undefined), {});
  const hash = hashToken('token');
  assert.equal(hash, hashToken('token'));
  assert.equal(hash.length, 64);
});

test('builds secure session and temporary cookies', () => {
  const session = sessionCookie('abc', config);
  assert.match(session, /^quiz_session=abc/);
  assert.match(session, /HttpOnly/);
  assert.match(session, /Secure/);
  assert.match(session, /SameSite=Lax/);
  assert.match(session, /Path=\//);
  assert.match(session, /Max-Age=3600/);

  const temp = tempCookie('quiz_oauth_state', 'state', config);
  assert.match(temp, /Path=\/auth/);
  assert.match(temp, /Max-Age=600/);
});

test('normalizes return paths to prevent open redirects', () => {
  assert.equal(normalizeReturnTo('/?room=ABC'), '/?room=ABC');
  assert.equal(normalizeReturnTo('https://evil.example'), '/');
  assert.equal(normalizeReturnTo('//evil.example'), '/');
  assert.equal(normalizeReturnTo('/\\evil'), '/');
  assert.equal(normalizeReturnTo(undefined), '/');
});
