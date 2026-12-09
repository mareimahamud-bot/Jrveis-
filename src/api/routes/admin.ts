import { FastifyInstance } from 'fastify';
import { requireAuth, requireRoles } from '../auth-middleware';
import { prisma } from '../../database/prisma';
import { agentRegistry } from '../../agents/registry/agent-registry';
import { listManagers } from '../../managers/manager-registry';
import { z } from 'zod';
import { badRequest, notFound } from '../errors';
import { UserRole } from '@prisma/client';

const adminOnly = [requireAuth, requireRoles([UserRole.ADMIN])];

export async function adminRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/admin/overview', { preHandler: adminOnly }, async (_request, reply) => {
    const [users, projects, tasks, approvals, devices, auditLogs] = await Promise.all([
      prisma.user.count(),
      prisma.project.count(),
      prisma.task.count(),
      prisma.approval.count({ where: { status: 'PENDING' } }),
      prisma.deviceRegistration.count(),
      prisma.auditLog.count(),
    ]);
    return reply.send({
      counts: { users, projects, tasks, pendingApprovals: approvals, devices, auditLogs },
      agents: agentRegistry.getStatus(),
      managers: listManagers().map((m) => ({ id: m.id, name: m.name })),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/v1/admin/users', { preHandler: adminOnly }, async (_request, reply) => {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: { id: true, email: true, name: true, role: true, status: true, createdAt: true, lastLoginAt: true },
    });
    return reply.send({ users });
  });

  app.patch('/api/v1/admin/users/:id', { preHandler: adminOnly }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const schema = z.object({ role: z.enum(['USER', 'ADMIN', 'OPERATOR']).optional(), status: z.enum(['ACTIVE', 'DISABLED']).optional() });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid user update', parsed.error.flatten());
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) throw notFound('User not found');
    const user = await prisma.user.update({ where: { id }, data: parsed.data, select: { id: true, email: true, name: true, role: true, status: true } });
    return reply.send({ user });
  });

  app.get('/api/v1/admin/audit-logs', { preHandler: adminOnly }, async (request, reply) => {
    const q = request.query as { limit?: string; action?: string; actorUserId?: string };
    const logs = await prisma.auditLog.findMany({
      where: { action: q.action, actorUserId: q.actorUserId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Number(q.limit ?? 100), 500),
    });
    return reply.send({ logs });
  });

  app.get('/api/v1/admin/agents', { preHandler: adminOnly }, async (_request, reply) => {
    return reply.send({ status: agentRegistry.getStatus(), departments: agentRegistry.getDepartments() });
  });
}
