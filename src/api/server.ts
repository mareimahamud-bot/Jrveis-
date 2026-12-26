import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { Server as SocketIOServer } from 'socket.io';
import IORedis from 'ioredis';
import crypto from 'crypto';
import { env, corsOrigins } from '../config/env';
import { logger } from '../monitoring/logger';
import { AppError } from './errors';
import { authRoutes } from './routes/auth';
import { healthRoutes } from './routes/health';
import { jarvisRoutes } from './routes/jarvis';
import { projectRoutes } from './routes/projects';
import { taskRoutes } from './routes/tasks';
import { approvalRoutes } from './routes/approvals';
import { notificationRoutes } from './routes/notifications';
import { agentRoutes } from './routes/agents';
import { managerRoutes } from './routes/managers';
import { providerRoutes } from './routes/providers';
import { toolRoutes } from './routes/tools';
import { memoryRoutes } from './routes/memory';
import { fileRoutes } from './routes/files';
import { deviceRoutes } from './routes/devices';
import { voiceRoutes } from './routes/voice';
import { creativeRoutes } from './routes/creative';
import { researchRoutes } from './routes/research';
import { oauthRoutes } from './routes/oauth';
import { adminRoutes } from './routes/admin';
import { pluginRoutes } from './routes/plugins';
import { eventBus, REALTIME_CHANNEL, RealtimeEvent, EVENT_ORIGIN } from '../monitoring/events';
import { verifyAccessToken } from '../security/jwt';

export async function buildServer(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: logger as any,
    requestIdHeader: 'x-request-id',
    genReqId: () => crypto.randomUUID(),
    bodyLimit: 5 * 1024 * 1024, // 5MB (audio uploads should use dedicated storage/upload flow)
  });

  await app.register(cors, {
    origin: corsOrigins.length > 0 ? corsOrigins : true,
    credentials: true,
  });

  await app.register(helmet, { global: true });

  await app.register(rateLimit, {
    max: 200,
    timeWindow: '1 minute',
    allowList: ['127.0.0.1'],
  });

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'JARVIS AI OS API',
        description: 'JARVIS AI Operating System backend API (Phase 1-4 foundation).',
        version: '0.1.0',
      },
      servers: [{ url: env.API_BASE_URL }],
      components: {
        securitySchemes: {
          bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
      },
      security: [{ bearerAuth: [] }],
      tags: [
        { name: 'health' },
        { name: 'auth' },
        { name: 'jarvis' },
        { name: 'projects' },
        { name: 'tasks' },
        { name: 'agents' },
        { name: 'managers' },
        { name: 'tools' },
        { name: 'integrations' },
        { name: 'models' },
        { name: 'memory' },
        { name: 'files' },
        { name: 'voice' },
        { name: 'creative' },
        { name: 'research' },
        { name: 'oauth' },
        { name: 'devices' },
        { name: 'approvals' },
        { name: 'notifications' },
        { name: 'admin' },
      ],
    },
  });

  await app.register(swaggerUi, { routePrefix: '/docs' });

  // Error handler
  app.setErrorHandler((err, request, reply) => {
    const isAppError = err instanceof AppError;
    const statusCode = isAppError ? err.statusCode : (err as any).statusCode ?? 500;
    const code = isAppError ? err.code : 'INTERNAL_ERROR';
    const message = statusCode >= 500 && env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';

    if (statusCode >= 500) {
      request.log.error({ err, reqId: request.id }, 'Unhandled error');
    } else {
      request.log.warn({ err: { message: err.message, code }, reqId: request.id }, 'Request error');
    }

    reply.status(statusCode).send({
      error: {
        code,
        message,
        details: isAppError ? err.details : undefined,
        requestId: request.id,
      },
    });
  });

  // Routes
  await healthRoutes(app);
  await authRoutes(app);
  await jarvisRoutes(app);
  await projectRoutes(app);
  await taskRoutes(app);
  await approvalRoutes(app);
  await notificationRoutes(app);
  await agentRoutes(app);
  await managerRoutes(app);
  await providerRoutes(app);
  await toolRoutes(app);
  await memoryRoutes(app);
  await fileRoutes(app);
  await deviceRoutes(app);
  await voiceRoutes(app);
  await creativeRoutes(app);
  await researchRoutes(app);
  await oauthRoutes(app);
  await adminRoutes(app);
  await pluginRoutes(app);

  // Socket.IO for real-time events (same HTTP server)
  const io = new SocketIOServer(app.server, {
    cors: { origin: corsOrigins.length > 0 ? corsOrigins : true, credentials: true },
    path: '/ws',
  });

  io.use(async (socket, next) => {
    try {
      const token = (socket.handshake.auth?.token as string) || (socket.handshake.headers.authorization?.toString().replace('Bearer ', '') ?? '');
      if (!token) return next(new Error('Authentication required'));
      const payload = await verifyAccessToken(token);
      (socket.data as any).userId = payload.sub;
      (socket.data as any).sessionId = payload.sid;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = (socket.data as any).userId as string;
    socket.join(`user:${userId}`);
    socket.emit('connected', { ok: true, userId, timestamp: new Date().toISOString() });

    socket.on('subscribe:project', (projectId: string) => {
      if (typeof projectId === 'string' && projectId.length < 100) {
        socket.join(`project:${projectId}`);
      }
    });

    socket.on('unsubscribe:project', (projectId: string) => {
      if (typeof projectId === 'string') {
        socket.leave(`project:${projectId}`);
      }
    });
  });

  // Forward in-process events to Socket.IO rooms
  eventBus.on('event', (event: RealtimeEvent) => {
    if (event.userId) io.to(`user:${event.userId}`).emit(event.type, event);
    if (event.projectId) io.to(`project:${event.projectId}`).emit(event.type, event);
  });

  // Subscribe to Redis pub/sub for cross-process events (worker -> api)
  const sub = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null, lazyConnect: true });
  sub.on('error', (err) => logger.warn({ err }, 'Redis subscriber error'));
  try {
    await sub.connect();
    await sub.subscribe(REALTIME_CHANNEL);
    sub.on('message', (_channel, message) => {
      try {
        const event = JSON.parse(message) as RealtimeEvent;
        // Skip events that originated from this process (already forwarded via eventBus listener).
        if (event.origin === EVENT_ORIGIN) return;
        if (event.userId) io.to(`user:${event.userId}`).emit(event.type, event);
        if (event.projectId) io.to(`project:${event.projectId}`).emit(event.type, event);
      } catch (err) {
        logger.warn({ err }, 'Failed to parse realtime event from Redis');
      }
    });
  } catch (err) {
    logger.warn({ err }, 'Redis subscriber not started; cross-process realtime events disabled');
  }

  app.addHook('onClose', async () => {
    await sub.quit().catch(() => sub.disconnect());
    io.close();
  });

  return app;
}
