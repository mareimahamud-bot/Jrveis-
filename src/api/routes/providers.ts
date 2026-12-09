import { FastifyInstance } from 'fastify';
import { requireAuth, requireRoles } from '../auth-middleware';
import { providerGateway } from '../../providers/gateway';
import { prisma } from '../../database/prisma';
import { z } from 'zod';
import { badRequest, notFound } from '../errors';
import { writeAuditLog } from '../../security/audit';
import { UserRole } from '@prisma/client';

export async function providerRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/models/providers', { preHandler: [requireAuth] }, async (_request, reply) => {
    const providers = providerGateway.listProviders();
    return reply.send({ providers });
  });

  app.get('/api/v1/models/health', { preHandler: [requireAuth] }, async (_request, reply) => {
    const health = await providerGateway.health();
    return reply.send({ health });
  });

  app.get('/api/v1/models/configs', { preHandler: [requireAuth] }, async (_request, reply) => {
    const configs = await prisma.providerConfig.findMany({ orderBy: [{ type: 'asc' }, { provider: 'asc' }] });
    return reply.send({ configs });
  });

  app.post('/api/v1/models/configs', { preHandler: [requireAuth, requireRoles([UserRole.ADMIN])] }, async (request, reply) => {
    const schema = z.object({
      name: z.string().min(1),
      type: z.enum(['LLM', 'STT', 'TTS', 'IMAGE', 'VIDEO', 'AUDIO', 'EMBEDDING', 'THREED']),
      provider: z.string().min(1),
      baseUrl: z.string().url().optional(),
      model: z.string().optional(),
      enabled: z.boolean().optional(),
      isDefault: z.boolean().optional(),
      config: z.record(z.any()).optional(),
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid provider config', parsed.error.flatten());
    const cfg = await prisma.providerConfig.create({ data: { ...parsed.data, config: (parsed.data.config as any) ?? undefined } });
    await writeAuditLog({ actorUserId: request.authUser!.id, actorType: 'admin', action: 'provider.config.created', resourceType: 'provider_config', resourceId: cfg.id, metadata: { provider: cfg.provider, type: cfg.type } });
    return reply.code(201).send({ config: cfg });
  });

  app.patch('/api/v1/models/configs/:id', { preHandler: [requireAuth, requireRoles([UserRole.ADMIN])] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const schema = z.object({
      name: z.string().min(1).optional(),
      baseUrl: z.string().url().optional().nullable(),
      model: z.string().optional().nullable(),
      enabled: z.boolean().optional(),
      isDefault: z.boolean().optional(),
      config: z.record(z.any()).optional(),
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid provider config update', parsed.error.flatten());
    const existing = await prisma.providerConfig.findUnique({ where: { id } });
    if (!existing) throw notFound('Provider config not found');
    const cfg = await prisma.providerConfig.update({ where: { id }, data: { ...parsed.data, config: (parsed.data.config as any) ?? undefined } });
    await writeAuditLog({ actorUserId: request.authUser!.id, actorType: 'admin', action: 'provider.config.updated', resourceType: 'provider_config', resourceId: cfg.id });
    return reply.send({ config: cfg });
  });
}
