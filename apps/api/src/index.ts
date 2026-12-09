// One process: REST (Fastify) + realtime (Socket.IO) on the same port.
// Runs as TypeScript directly (Node >= 22.18 strips types), so there's no build output to deploy.

import type { Health } from '@dink/shared';
import cors from '@fastify/cors';
import Fastify from 'fastify';
import { Server } from 'socket.io';

const app = Fastify({ logger: true });
await app.register(cors, { origin: true });

app.get(
  '/health',
  async (): Promise<Health> => ({
    status: 'ok',
    uptime: Math.round(process.uptime()),
    version: '0.1.0',
  }),
);

const io = new Server(app.server, { cors: { origin: true } });
io.on('connection', (socket) => {
  app.log.info({ socketId: socket.id }, 'socket connected');
});

// '::' listens on IPv4 + IPv6, so `localhost` works whichever one the client resolves.
await app.listen({ port: Number(process.env.PORT ?? 4000), host: '::' });
