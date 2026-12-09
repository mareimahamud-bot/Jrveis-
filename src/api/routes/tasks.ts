import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../auth-middleware';
import { taskService } from '../../workflows/task.service';
import { badRequest } from '../errors';
import { TaskStatus } from '@prisma/client';
import { assertConversationOwnedBy, assertProjectOwnedBy, assertTaskOwnedBy } from '../ownership';

const createTaskSchema = z.object({
  projectId: z.string().uuid().optional(),
  conversationId: z.string().uuid().optional(),
  parentTaskId: z.string().uuid().optional(),
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(10000),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'CRITICAL']).optional(),
  assignedManager: z.string().optional(),
  assignedAgentId: z.string().optional(),
  requiresApproval: z.boolean().optional(),
  idempotencyKey: z.string().min(1).max(200).optional(),
});

export async function taskRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/v1/tasks', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const parsed = createTaskSchema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid task payload', parsed.error.flatten());
    // A task may only reference projects/conversations/tasks owned by the caller.
    if (parsed.data.projectId) await assertProjectOwnedBy(parsed.data.projectId, auth.id);
    if (parsed.data.conversationId) await assertConversationOwnedBy(parsed.data.conversationId, auth.id);
    if (parsed.data.parentTaskId) await assertTaskOwnedBy(parsed.data.parentTaskId, auth.id);
    const task = await taskService.create({ userId: auth.id, ...parsed.data });
    return reply.code(201).send({ task });
  });

  app.get('/api/v1/tasks', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const query = request.query as { projectId?: string; status?: string; limit?: string };
    const status = query.status as TaskStatus | undefined;
    const tasks = await taskService.listForUser(auth.id, {
      projectId: query.projectId,
      status,
      limit: query.limit ? Number(query.limit) : undefined,
    });
    return reply.send({ tasks });
  });

  app.get('/api/v1/tasks/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const { id } = request.params as { id: string };
    const task = await taskService.getForUser(id, auth.id);
    return reply.send({ task });
  });

  app.post('/api/v1/tasks/:id/cancel', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const { id } = request.params as { id: string };
    const task = await taskService.cancel(id, auth.id);
    return reply.send({ task });
  });

  app.post('/api/v1/tasks/:id/transition', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const { id } = request.params as { id: string };
    const body = z.object({ status: z.enum(['CREATED','PLANNING','WAITING_FOR_TOOLS','WAITING_FOR_APPROVAL','QUEUED','RUNNING','VALIDATING','COMPLETED','FAILED','CANCELLED']), message: z.string().optional() }).safeParse(request.body);
    if (!body.success) throw badRequest('Invalid transition payload', body.error.flatten());
    // Only the task owner may drive its state machine. (taskService.transition
    // itself is also used by the worker/system, so the ownership check lives here.)
    await assertTaskOwnedBy(id, auth.id);
    const task = await taskService.transition(id, body.data.status as TaskStatus, { type: 'user', id: auth.id, userId: auth.id }, body.data.message);
    return reply.send({ task });
  });
}
