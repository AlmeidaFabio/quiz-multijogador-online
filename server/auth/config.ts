export type AuthConfig = {
  databaseUrl: string;
  googleClientId: string;
  googleClientSecret: string;
  googleRedirectUri: string;
  googleTokenUrl: string;
  googleUserInfoUrl: string;
  appUrl: string;
  cookieSecure: boolean;
  sessionTtlMs: number;
};

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
};

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function readAuthConfig(env: NodeJS.ProcessEnv = process.env): AuthConfig | null {
  const databaseUrl = env.DATABASE_URL?.trim();
  const googleClientId = env.GOOGLE_CLIENT_ID?.trim();
  const googleClientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  if (!databaseUrl || !googleClientId || !googleClientSecret) {
    return null;
  }

  const appUrl = (env.APP_URL?.trim() || 'http://localhost:5173').replace(/\/+$/, '');
  return {
    databaseUrl,
    googleClientId,
    googleClientSecret,
    googleRedirectUri: env.GOOGLE_REDIRECT_URI?.trim() || 'http://localhost:3000/auth/google/callback',
    googleTokenUrl: env.GOOGLE_TOKEN_URL?.trim() || 'https://oauth2.googleapis.com/token',
    googleUserInfoUrl: env.GOOGLE_USERINFO_URL?.trim() || 'https://openidconnect.googleapis.com/v1/userinfo',
    appUrl,
    cookieSecure: appUrl.startsWith('https://') || env.NODE_ENV === 'production',
    sessionTtlMs: SESSION_TTL_MS
  };
}
