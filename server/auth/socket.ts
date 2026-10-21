import type { FastifyBaseLogger } from 'fastify';
import type { Server } from 'socket.io';
import { hashToken, parseCookies, SESSION_COOKIE } from './cookies.ts';
import type { AuthStore } from './store.ts';

export function attachSocketAuth(io: Server, store: AuthStore | null, logger: FastifyBaseLogger): void {
  io.use(async (socket, next) => {
    if (!store) {
      next();
      return;
    }
    try {
      const token = parseCookies(socket.handshake.headers.cookie)[SESSION_COOKIE];
      if (token) {
        const tokenHash = hashToken(token);
        const user = await store.findUserBySession(tokenHash);
        if (user) {
          socket.data.authUser = user;
          socket.data.sessionTokenHash = tokenHash;
        }
      }
    } catch (error) {
      logger.error({ err: error }, 'Failed to resolve socket session');
    }
    next();
  });
}
