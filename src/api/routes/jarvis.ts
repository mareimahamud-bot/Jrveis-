import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../auth-middleware';
import { jarvisService } from '../../jarvis/jarvis.service';
import { badRequest } from '../errors';
import { prisma } from '../../database/prisma';
import { conversationService } from '../../jarvis/conversation/conversation.service';
import { assertProjectOwnedBy } from '../ownership';

const chatSchema = z.object({
  conversationId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  message: z.string().min(1).max(20000),
  modality: z.enum(['text', 'voice']).optional(),
  mode: z.enum(['personal_assistant', 'project_manager', 'autonomous_execution']).optional(),
});

export async function jarvisRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/v1/jarvis/chat', { preHandler: [requireAuth] }, async (request, reply) => {
    const parsed = chatSchema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid chat payload', parsed.error.flatten());
    const auth = request.authUser!;

    // A chat (and the tasks it creates) may only attach to the caller's own project.
    if (parsed.data.projectId) await assertProjectOwnedBy(parsed.data.projectId, auth.id);

    const result = await jarvisService.chat({
      userId: auth.id,
      conversationId: parsed.data.conversationId,
      projectId: parsed.data.projectId,
      message: parsed.data.message,
      modality: parsed.data.modality,
      requestedMode: parsed.data.mode,
    });

    return reply.send(result);
  });

  app.get('/api/v1/jarvis/conversations', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const conversations = await conversationService.listConversations(auth.id);
    return reply.send({ conversations });
  });

  app.get('/api/v1/jarvis/conversations/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const { id } = request.params as { id: string };
    const conversation = await conversationService.getConversationForUser(id, auth.id);
    return reply.send({ conversation });
  });

  app.get('/api/v1/jarvis/status', { preHandler: [requireAuth] }, async (_request, reply) => {
    const [taskCounts, agentStatus] = await Promise.all([
      prisma.task.groupBy({ by: ['status'], _count: { _all: true } }),
      Promise.resolve((await import('../../agents/registry/agent-registry')).agentRegistry.getStatus()),
    ]);
    return reply.send({
      jarvis: 'online',
      mode: 'planning-and-orchestration',
      tasks: taskCounts,
      agents: agentStatus,
      timestamp: new Date().toISOString(),
    });
  });
}
