import { FastifyInstance } from 'fastify';
import { requireAuth } from '../auth-middleware';
import { agentRegistry } from '../../agents/registry/agent-registry';
import { badRequest, notFound } from '../errors';

export async function agentRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/agents', { preHandler: [requireAuth] }, async (request, reply) => {
    const q = request.query as { department?: string; manager?: string; search?: string; enabled?: string };
    agentRegistry.load();
    let agents = agentRegistry.listAll();
    if (q.department) agents = agents.filter((a) => a.department === q.department);
    if (q.manager) agents = agents.filter((a) => a.managerId === q.manager);
    if (q.enabled === 'true') agents = agents.filter((a) => a.enabled);
    if (q.enabled === 'false') agents = agents.filter((a) => !a.enabled);
    if (q.search) {
      const s = q.search.toLowerCase();
      agents = agents.filter((a) => [a.id, a.name, a.role, a.scope, a.department].join(' ').toLowerCase().includes(s));
    }
    return reply.send({ total: agents.length, agents });
  });

  app.get('/api/v1/agents/status', { preHandler: [requireAuth] }, async (_request, reply) => {
    return reply.send(agentRegistry.getStatus());
  });

  app.get('/api/v1/agents/departments', { preHandler: [requireAuth] }, async (_request, reply) => {
    return reply.send({ departments: agentRegistry.getDepartments() });
  });

  app.get('/api/v1/agents/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const agent = agentRegistry.getById(id);
    if (!agent) throw notFound('Agent not found');
    return reply.send({ agent });
  });

  app.post('/api/v1/agents/route', { preHandler: [requireAuth] }, async (request, reply) => {
    const body = request.body as { goal?: string; department?: string; managerId?: string; limit?: number };
    const goal = (body?.goal ?? '').trim();
    if (!goal) throw badRequest('Goal is required');
    const matches = agentRegistry.route(goal, { department: body.department, managerId: body.managerId, limit: body.limit });
    return reply.send({ goal, matches });
  });
}
