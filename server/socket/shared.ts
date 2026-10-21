import type { Socket } from 'socket.io';
import type { AuthStore } from '../auth/store.ts';
import { rateLimitConfig } from '../config.ts';
import { consumeSharedRateLimit } from '../shared-store.ts';
import type { Room } from '../types.ts';

export type Ack<T = object> = (result:
  | ({ ok: true } & T)
  | { ok: false; message: string; errorCode?: string; position?: number; total?: number }
) => void;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function requestIp(socket: Socket): string {
  return socket.handshake.address || 'unknown';
}

export function playerForSocket(room: Room, socket: Socket) {
  const playerId = socket.data.playerId as string | undefined;
  return playerId ? room.players.get(playerId) : undefined;
}

export async function requireAuthenticatedUser(socket: Socket, store: AuthStore | null, ack?: Ack): Promise<boolean> {
  const tokenHash = socket.data.sessionTokenHash as string | undefined;
  if (store && tokenHash) {
    try {
      const user = await store.findUserBySession(tokenHash);
      if (user) {
        socket.data.authUser = user;
        return true;
      }
    } catch {
      // A falha de banco é tratada como sessão inválida.
    }
  }
  delete socket.data.authUser;
  delete socket.data.sessionTokenHash;
  ack?.({
    ok: false,
    errorCode: 'AUTH_REQUIRED',
    message: 'Entre com sua conta Google para criar uma sala.'
  });
  return false;
}

export async function allowSocketAction(socket: Socket, action: string, limit: number, ack?: Ack): Promise<boolean> {
  const key = `${action}:${socket.handshake.address || 'unknown'}`;
  const result = await consumeSharedRateLimit(key, limit, rateLimitConfig.windowMs);
  if (result.allowed) {
    return true;
  }
  const seconds = Math.max(1, Math.ceil(result.retryAfterMs / 1000));
  ack?.({ ok: false, message: `Muitas tentativas. Aguarde ${seconds} segundo(s) e tente novamente.` });
  return false;
}
