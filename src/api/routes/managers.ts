import { FastifyInstance } from 'fastify';
import { requireAuth } from '../auth-middleware';
import { listManagers, getManagerById } from '../../managers/manager-registry';
import { agentRegistry } from '../../agents/registry/agent-registry';
import { notFound } from '../errors';

export async function managerRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/managers', { preHandler: [requireAuth] }, async (_request, reply) => {
    const managers = listManagers().map((m) => ({
      ...m,
      agentCount: agentRegistry.listByManager(m.id).length,
    }));
    return reply.send({ managers });
  });

  app.get('/api/v1/managers/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const manager = getManagerById(id);
    if (!manager) throw notFound('Manager not found');
    const agents = agentRegistry.listByManager(id).map((a) => ({ id: a.id, name: a.name, department: a.department, role: a.role, enabled: a.enabled }));
    return reply.send({ manager: { ...manager, agentCount: agents.length }, agents });
  });
}
