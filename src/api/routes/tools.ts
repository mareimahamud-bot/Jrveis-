import { FastifyInstance } from 'fastify';
import { requireAuth } from '../auth-middleware';
import { toolRegistry } from '../../tools/tool-registry';
import { integrationRegistry } from '../../integrations/integration-registry';
import { z } from 'zod';
import { badRequest, notFound } from '../errors';
import { prisma } from '../../database/prisma';
import { writeAuditLog } from '../../security/audit';

export async function toolRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/tools', { preHandler: [requireAuth] }, async (_request, reply) => {
    return reply.send({ tools: toolRegistry.list() });
  });

  app.get('/api/v1/tools/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const tool = toolRegistry.get(id);
    if (!tool) throw notFound('Tool not found');
    return reply.send({ tool });
  });

  app.get('/api/v1/integrations', { preHandler: [requireAuth] }, async (_request, reply) => {
    return reply.send({ integrations: integrationRegistry.list() });
  });

  app.get('/api/v1/integrations/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const integration = integrationRegistry.get(id);
    if (!integration) throw notFound('Integration not found');
    return reply.send({ integration });
  });

  app.get('/api/v1/integrations/connections/me', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const connections = await prisma.integrationConnection.findMany({ where: { userId: auth.id }, orderBy: { updatedAt: 'desc' } });
    return reply.send({ connections });
  });

  app.post('/api/v1/integrations/:id/connect', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const { id } = request.params as { id: string };
    const integration = integrationRegistry.get(id);
    if (!integration) throw notFound('Integration not found');

    const schema = z.object({
      scopes: z.array(z.string()).optional(),
      credentialsRef: z.string().optional(), // reference to secret manager/vault only
      metadata: z.record(z.any()).optional(),
    });
    const parsed = schema.safeParse(request.body ?? {});
    if (!parsed.success) throw badRequest('Invalid connection payload', parsed.error.flatten());

    // We never store raw secrets here. credentialsRef must point to a secret manager entry.
    const connection = await prisma.integrationConnection.upsert({
      where: { userId_integrationId: { userId: auth.id, integrationId: id } },
      update: {
        provider: integration.provider,
        status: parsed.data.credentialsRef ? 'CONNECTED' : 'DISCONNECTED',
        scopes: parsed.data.scopes ?? integration.requiredScopes,
        credentialsRef: parsed.data.credentialsRef ?? null,
        metadata: (parsed.data.metadata as any) ?? undefined,
        lastHealthAt: parsed.data.credentialsRef ? new Date() : null,
        lastError: parsed.data.credentialsRef ? null : 'No credentialsRef provided; connection registered but not active.',
      },
      create: {
        userId: auth.id,
        integrationId: id,
        provider: integration.provider,
        status: parsed.data.credentialsRef ? 'CONNECTED' : 'DISCONNECTED',
        scopes: parsed.data.scopes ?? integration.requiredScopes,
        credentialsRef: parsed.data.credentialsRef ?? null,
        metadata: (parsed.data.metadata as any) ?? undefined,
        lastError: parsed.data.credentialsRef ? null : 'No credentialsRef provided; connection registered but not active.',
      },
    });

    await writeAuditLog({
      actorUserId: auth.id,
      actorType: 'user',
      action: 'integration.connect',
      resourceType: 'integration_connection',
      resourceId: connection.id,
      metadata: { integrationId: id, status: connection.status },
    });

    return reply.send({
      connection,
      note: 'JARVIS stores only a credentialsRef (secret-manager reference), never raw secrets. Actual OAuth/token setup must be completed via the configured secret manager/integration flow.',
    });
  });
}
