import { FastifyInstance } from 'fastify';
import { prisma } from '../../database/prisma';
import { redis } from '../../queues/redis';
import { env } from '../../config/env';
import { gervizEngineHealth } from '../../integrations/gerviz-engine-client';

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get('/health', async (_request, reply) => {
    return reply.send({ status: 'ok', service: env.APP_NAME, timestamp: new Date().toISOString() });
  });

  app.get('/health/ready', async (_request, reply) => {
    const checks: Record<string, { ok: boolean; latencyMs?: number; error?: string }> = {};

    const dbStart = Date.now();
    try {
      await prisma.$queryRaw`SELECT 1`;
      checks.database = { ok: true, latencyMs: Date.now() - dbStart };
    } catch (err: any) {
      checks.database = { ok: false, latencyMs: Date.now() - dbStart, error: err?.message ?? 'db error' };
    }

    const redisStart = Date.now();
    try {
      const pong = await redis.ping();
      checks.redis = { ok: pong === 'PONG', latencyMs: Date.now() - redisStart };
    } catch (err: any) {
      checks.redis = { ok: false, latencyMs: Date.now() - redisStart, error: err?.message ?? 'redis error' };
    }

    checks.gervizEngine = await gervizEngineHealth();
    const allOk = Object.values(checks).every((c) => c.ok);
    return reply.code(allOk ? 200 : 503).send({
      status: allOk ? 'ready' : 'degraded',
      timestamp: new Date().toISOString(),
      checks,
    });
  });
}
