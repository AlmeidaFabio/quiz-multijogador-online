import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { parseCookie, stringifySetCookie } from 'cookie';
import type { AuthConfig } from './config.ts';

export const SESSION_COOKIE = 'quiz_session';
export const OAUTH_STATE_COOKIE = 'quiz_oauth_state';
export const OAUTH_VERIFIER_COOKIE = 'quiz_oauth_verifier';
export const OAUTH_RETURN_COOKIE = 'quiz_oauth_return';

const TEMP_COOKIE_MAX_AGE_SECONDS = 10 * 60;

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

export function parseCookies(header: string | string[] | undefined): Record<string, string> {
  const value = Array.isArray(header) ? header.join('; ') : header;
  if (!value) return {};
  const parsed = parseCookie(value);
  const cookies: Record<string, string> = {};
  for (const [name, cookieValue] of Object.entries(parsed)) {
    if (cookieValue !== undefined) {
      cookies[name] = cookieValue;
    }
  }
  return cookies;
}

export function sessionCookie(token: string, config: AuthConfig): string {
  return stringifySetCookie({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor(config.sessionTtlMs / 1000)
  });
}

export function clearedSessionCookie(config: AuthConfig): string {
  return stringifySetCookie({
    name: SESSION_COOKIE,
    value: '',
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'lax',
    path: '/',
    maxAge: 0
  });
}

export function tempCookie(name: string, value: string, config: AuthConfig): string {
  return stringifySetCookie({
    name,
    value,
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'lax',
    path: '/auth',
    maxAge: TEMP_COOKIE_MAX_AGE_SECONDS
  });
}

export function clearedTempCookie(name: string, config: AuthConfig): string {
  return stringifySetCookie({
    name,
    value: '',
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'lax',
    path: '/auth',
    maxAge: 0
  });
}

export function normalizeReturnTo(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return '/';
  }
  return value;
}
