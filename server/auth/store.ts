import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import type { AuthUser } from './config.ts';
import { createAuthPool, ensureAuthSchema } from './db.ts';

export type GoogleIdentity = {
  googleSub: string;
  email: string;
  name: string;
  avatarUrl: string | null;
};

export interface AuthStore {
  init(): Promise<void>;
  upsertGoogleUser(identity: GoogleIdentity): Promise<AuthUser>;
  createSession(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  findUserBySession(tokenHash: string): Promise<AuthUser | null>;
  deleteSession(tokenHash: string): Promise<void>;
  close(): Promise<void>;
}

type UserRow = {
  id: string;
  email: string;
  name: string;
  avatar_url: string | null;
};

function toUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatarUrl: row.avatar_url
  };
}

export class PostgresAuthStore implements AuthStore {
  private readonly pool: Pool;

  constructor(connectionString: string) {
    this.pool = createAuthPool(connectionString);
  }

  async init(): Promise<void> {
    await ensureAuthSchema(this.pool);
  }

  async upsertGoogleUser(identity: GoogleIdentity): Promise<AuthUser> {
    const result = await this.pool.query<UserRow>(
      `INSERT INTO users (id, google_sub, email, name, avatar_url)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (google_sub) DO UPDATE SET
         email = EXCLUDED.email,
         name = EXCLUDED.name,
         avatar_url = EXCLUDED.avatar_url,
         updated_at = now()
       RETURNING id, email, name, avatar_url`,
      [randomUUID(), identity.googleSub, identity.email, identity.name, identity.avatarUrl]
    );
    return toUser(result.rows[0]);
  }

  async createSession(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    await this.pool.query(
      'INSERT INTO sessions (id, user_id, expires_at) VALUES ($1, $2, $3)',
      [tokenHash, userId, expiresAt]
    );
  }

  async findUserBySession(tokenHash: string): Promise<AuthUser | null> {
    const result = await this.pool.query<UserRow>(
      `SELECT u.id, u.email, u.name, u.avatar_url
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = $1 AND s.expires_at > now()`,
      [tokenHash]
    );
    const row = result.rows[0];
    return row ? toUser(row) : null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.pool.query('DELETE FROM sessions WHERE id = $1', [tokenHash]);
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
