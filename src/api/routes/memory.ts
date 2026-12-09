import { FastifyInstance } from 'fastify';
import { requireAuth } from '../auth-middleware';
import { memoryService } from '../../jarvis/memory/memory.service';
import { z } from 'zod';
import { badRequest } from '../errors';
import { MemoryScope } from '@prisma/client';
import { assertProjectOwnedBy } from '../ownership';

export async function memoryRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/memory', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const q = request.query as { scope?: string; projectId?: string; agentId?: string; key?: string };
    const scope = (q.scope as MemoryScope) ?? 'USER';
    if (!['USER', 'PROJECT', 'AGENT', 'SHARED'].includes(scope)) throw badRequest('Invalid scope');

    // Project memory belongs to the project owner; another user's projectId
    // must not leak its memory.
    if (scope === 'PROJECT' && q.projectId) await assertProjectOwnedBy(q.projectId, auth.id);

    if (q.key) {
      const item = await memoryService.get({ scope, userId: scope === 'USER' ? auth.id : undefined, projectId: q.projectId, agentId: q.agentId, key: q.key });
      return reply.send({ item });
    }

    const items = await memoryService.list({
      scope,
      userId: scope === 'USER' ? auth.id : undefined,
      projectId: q.projectId,
      agentId: q.agentId,
      limit: 100,
    });
    return reply.send({ items });
  });

  app.post('/api/v1/memory', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const schema = z.object({
      scope: z.enum(['USER', 'PROJECT', 'AGENT', 'SHARED']),
      projectId: z.string().uuid().optional(),
      agentId: z.string().optional(),
      key: z.string().min(1).max(200),
      value: z.any(),
      source: z.string().optional(),
      confidence: z.number().min(0).max(1).optional(),
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid memory payload', parsed.error.flatten());

    // Users may only write their own USER memory via this endpoint.
    if (parsed.data.scope === 'USER') {
      // force userId to current user
    }
    if (parsed.data.scope === 'SHARED' && auth.role !== 'ADMIN') {
      throw badRequest('Only admins may write SHARED memory');
    }
    // Project memory may only be written by the project owner.
    if (parsed.data.scope === 'PROJECT' && parsed.data.projectId) {
      await assertProjectOwnedBy(parsed.data.projectId, auth.id);
    }

    const item = await memoryService.put({
      userId: parsed.data.scope === 'USER' ? auth.id : undefined,
      projectId: parsed.data.projectId,
      agentId: parsed.data.agentId,
      scope: parsed.data.scope as MemoryScope,
      key: parsed.data.key,
      value: parsed.data.value,
      source: parsed.data.source ?? 'api',
      confidence: parsed.data.confidence,
    });
    return reply.code(201).send({ item });
  });
}
