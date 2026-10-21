import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { FastifyBaseLogger } from 'fastify';
import type { AuthConfig, AuthUser } from './config.ts';
import {
  clearedSessionCookie,
  clearedTempCookie,
  hashToken,
  normalizeReturnTo,
  OAUTH_RETURN_COOKIE,
  OAUTH_STATE_COOKIE,
  OAUTH_VERIFIER_COOKIE,
  parseCookies,
  randomToken,
  safeEqual,
  SESSION_COOKIE,
  sessionCookie,
  tempCookie
} from './cookies.ts';
import { createCodeChallenge, createCodeVerifier, createGoogleAuthorizationUrl, exchangeGoogleCode, fetchGoogleIdentity } from './google.ts';
import type { AuthStore } from './store.ts';

type AuthDependencies = {
  config: AuthConfig | null;
  store: AuthStore | null;
  logger: FastifyBaseLogger;
  fetchImpl?: typeof fetch;
};

async function sessionUser(request: FastifyRequest, store: AuthStore): Promise<AuthUser | null> {
  const token = parseCookies(request.headers.cookie)[SESSION_COOKIE];
  return token ? store.findUserBySession(hashToken(token)) : null;
}

function sameOrigin(request: FastifyRequest, appUrl: string): boolean {
  const origin = request.headers.origin;
  if (!origin) return true;
  try {
    const originUrl = new URL(origin);
    const appOrigin = new URL(appUrl);
    if (originUrl.origin === appOrigin.origin) return true;
    const isLoopback = (hostname: string) => hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
    return isLoopback(originUrl.hostname)
      && isLoopback(appOrigin.hostname)
      && originUrl.port === appOrigin.port;
  } catch {
    return false;
  }
}

export function registerAuthRoutes(app: FastifyInstance, { config, store, logger, fetchImpl = fetch }: AuthDependencies): void {
  app.get('/api/auth/config', async (_request, reply) => {
    reply.header('cache-control', 'no-store');
    return { enabled: Boolean(config && store) };
  });

  app.get('/api/auth/me', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    if (!config || !store) {
      return { user: null };
    }
    return { user: await sessionUser(request, store) };
  });

  app.post('/api/auth/logout', async (request, reply) => {
    if (!config || !store) {
      return reply.code(204).send();
    }
    if (!sameOrigin(request, config.appUrl)) {
      return reply.code(403).send({ message: 'Origem inválida.' });
    }
    const token = parseCookies(request.headers.cookie)[SESSION_COOKIE];
    if (token) {
      await store.deleteSession(hashToken(token));
    }
    return reply.header('set-cookie', clearedSessionCookie(config)).code(204).send();
  });

  app.get('/auth/google', async (request, reply) => {
    if (!config || !store) {
      return reply.code(503).send({ message: 'Login não configurado neste ambiente.' });
    }
    const returnTo = normalizeReturnTo((request.query as { returnTo?: string } | undefined)?.returnTo);
    const state = randomToken(24);
    const verifier = createCodeVerifier();
    const challenge = createCodeChallenge(verifier);

    return reply
      .header('set-cookie', [
        tempCookie(OAUTH_STATE_COOKIE, state, config),
        tempCookie(OAUTH_VERIFIER_COOKIE, verifier, config),
        tempCookie(OAUTH_RETURN_COOKIE, returnTo, config)
      ])
      .redirect(createGoogleAuthorizationUrl(config, state, challenge));
  });

  app.get('/auth/google/callback', async (request, reply) => {
    if (!config || !store) {
      return reply.code(503).send({ message: 'Login não configurado neste ambiente.' });
    }

    const cookies = parseCookies(request.headers.cookie);
    const query = request.query as { code?: string; state?: string; error?: string };
    const returnTo = normalizeReturnTo(cookies[OAUTH_RETURN_COOKIE]);
    const clearTempCookies = [
      clearedTempCookie(OAUTH_STATE_COOKIE, config),
      clearedTempCookie(OAUTH_VERIFIER_COOKIE, config),
      clearedTempCookie(OAUTH_RETURN_COOKIE, config)
    ];

    if (query.error) {
      return reply.header('set-cookie', clearTempCookies).redirect(`${config.appUrl}/?authError=google`);
    }
    if (!query.code || !query.state
        || !cookies[OAUTH_STATE_COOKIE]
        || !safeEqual(query.state, cookies[OAUTH_STATE_COOKIE])) {
      return reply.header('set-cookie', clearTempCookies).redirect(`${config.appUrl}/?authError=state`);
    }
    if (!cookies[OAUTH_VERIFIER_COOKIE]) {
      return reply.header('set-cookie', clearTempCookies).redirect(`${config.appUrl}/?authError=state`);
    }

    try {
      const accessToken = await exchangeGoogleCode(config, query.code, cookies[OAUTH_VERIFIER_COOKIE], fetchImpl);
      const identity = await fetchGoogleIdentity(config, accessToken, fetchImpl);
      const user = await store.upsertGoogleUser(identity);
      const token = randomToken(32);
      await store.createSession(user.id, hashToken(token), new Date(Date.now() + config.sessionTtlMs));
      return reply
        .header('set-cookie', [...clearTempCookies, sessionCookie(token, config)])
        .redirect(`${config.appUrl}${returnTo}`);
    } catch (error) {
      logger.error({ err: error }, 'Google OAuth callback failed');
      return reply.header('set-cookie', clearTempCookies).redirect(`${config.appUrl}/?authError=google`);
    }
  });
}
