import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import { Server } from 'socket.io';
import { readAuthConfig } from './auth/config.ts';
import { registerAuthRoutes } from './auth/routes.ts';
import { attachSocketAuth } from './auth/socket.ts';
import { PostgresAuthStore } from './auth/store.ts';
import { restoreRoom } from './game.ts';
import { registerHttpRoutes } from './http/routes.ts';
import { RoomRuntime } from './rooms/runtime.ts';
import { closeSharedStore, initializeSharedStore, restoreSharedRooms } from './shared-store.ts';
import { registerSocketHandlers } from './socket/handlers.ts';

const port = Number(process.env.PORT ?? 3000);
const authConfig = readAuthConfig();
const authStore = authConfig ? new PostgresAuthStore(authConfig.databaseUrl) : null;
if (authStore) {
  try {
    await authStore.init();
  } catch (error) {
    await authStore.close();
    throw error;
  }
}

const app = Fastify({ logger: true });
await app.register(cors, { origin: true });
registerHttpRoutes(app);
registerAuthRoutes(app, { config: authConfig, store: authStore, logger: app.log });

const io = new Server(app.server, {
  cors: { origin: true },
  transports: ['websocket', 'polling']
});
const runtime = new RoomRuntime(io, app.log);

await initializeSharedStore(io);
const restoredRooms = await restoreSharedRooms();
for (const room of restoredRooms) {
  restoreRoom(room);
  runtime.syncRoomTimers(room);
}
const timerRecoveryInterval = setInterval(() => runtime.syncAllRoomTimers(), 1000);
timerRecoveryInterval.unref();

attachSocketAuth(io, authStore, app.log);
registerSocketHandlers(io, runtime, app.log, authStore);

app.addHook('onClose', async () => {
  clearInterval(timerRecoveryInterval);
  runtime.dispose();
  await Promise.allSettled([closeSharedStore(), authStore?.close() ?? Promise.resolve()]);
});

try {
  await app.listen({ port, host: '0.0.0.0' });
} catch (error) {
  await Promise.allSettled([closeSharedStore(), authStore?.close() ?? Promise.resolve()]);
  throw error;
}
