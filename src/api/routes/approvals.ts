import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../auth-middleware';
import { prisma } from '../../database/prisma';
import { badRequest, notFound } from '../errors';
import { writeAuditLog } from '../../security/audit';
import { assertTaskOwnedBy } from '../ownership';

export async function approvalRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/approvals', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const approvals = await prisma.approval.findMany({
      where: { requestedForId: auth.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return reply.send({ approvals });
  });

  app.post('/api/v1/approvals', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const schema = z.object({
      taskId: z.string().uuid().optional(),
      type: z.enum(['SENSITIVE_ACTION', 'TOOL_CONNECTION', 'EXTERNAL_SEND', 'CODE_EXECUTION', 'DEVICE_ACTION', 'DEPLOYMENT', 'DATA_DELETION', 'OTHER']),
      title: z.string().min(1).max(200),
      description: z.string().min(1).max(5000),
      actionPayload: z.record(z.any()).optional(),
      expiresAt: z.string().datetime().optional(),
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid approval payload', parsed.error.flatten());

    // An approval may only reference the caller's own task.
    if (parsed.data.taskId) await assertTaskOwnedBy(parsed.data.taskId, auth.id);

    const approval = await prisma.approval.create({
      data: {
        taskId: parsed.data.taskId ?? null,
        requestedForId: auth.id,
        type: parsed.data.type,
        title: parsed.data.title,
        description: parsed.data.description,
        actionPayload: (parsed.data.actionPayload as any) ?? undefined,
        expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
      },
    });

    await writeAuditLog({
      actorUserId: auth.id,
      actorType: 'user',
      action: 'approval.requested',
      resourceType: 'approval',
      resourceId: approval.id,
      metadata: { type: approval.type, taskId: approval.taskId },
    });

    return reply.code(201).send({ approval });
  });

  app.post('/api/v1/approvals/:id/decide', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const { id } = request.params as { id: string };
    const schema = z.object({ decision: z.enum(['APPROVED', 'REJECTED']), note: z.string().max(2000).optional() });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid decision payload', parsed.error.flatten());

    const approval = await prisma.approval.findFirst({ where: { id, requestedForId: auth.id } });
    if (!approval) throw notFound('Approval not found');
    if (approval.status !== 'PENDING') throw badRequest(`Approval is already ${approval.status}`);

    const updated = await prisma.approval.update({
      where: { id },
      data: { status: parsed.data.decision, decidedById: auth.id, decidedAt: new Date(), decisionNote: parsed.data.note },
    });

    await writeAuditLog({
      actorUserId: auth.id,
      actorType: 'user',
      action: `approval.${parsed.data.decision.toLowerCase()}`,
      resourceType: 'approval',
      resourceId: approval.id,
      metadata: { type: approval.type, taskId: approval.taskId },
    });

    return reply.send({ approval: updated });
  });
}
