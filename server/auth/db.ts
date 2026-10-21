import { Pool } from 'pg';

export function createAuthPool(connectionString: string): Pool {
  const isLocal = /(^|@)(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(connectionString);
  return new Pool({
    connectionString,
    max: 5,
    ssl: isLocal ? undefined : { rejectUnauthorized: false }
  });
}

export async function ensureAuthSchema(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id uuid PRIMARY KEY,
      google_sub text UNIQUE NOT NULL,
      email text NOT NULL,
      name text NOT NULL,
      avatar_url text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id text PRIMARY KEY,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at timestamptz NOT NULL DEFAULT now(),
      expires_at timestamptz NOT NULL
    );

    CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions (user_id);
    CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions (expires_at);
  `);
  await pool.query('DELETE FROM sessions WHERE expires_at <= now()');
}
