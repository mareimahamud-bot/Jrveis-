import { FastifyInstance } from 'fastify';
import { requireAuth } from '../auth-middleware';
import { prisma } from '../../database/prisma';
import { z } from 'zod';
import { badRequest, notFound } from '../errors';
import { storageService } from '../../files/storage.service';
import { randomUUID } from 'crypto';
import { assertProjectOwnedBy, assertTaskOwnedBy } from '../ownership';

export async function fileRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/files', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const q = request.query as { projectId?: string; taskId?: string };
    const files = await prisma.fileArtifact.findMany({
      where: { ownerId: auth.id, projectId: q.projectId, taskId: q.taskId },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return reply.send({ files });
  });

  app.post('/api/v1/files', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const schema = z.object({
      projectId: z.string().uuid().optional(),
      taskId: z.string().uuid().optional(),
      name: z.string().min(1).max(255),
      content: z.string(),
      mimeType: z.string().optional(),
      metadata: z.record(z.any()).optional(),
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid file payload', parsed.error.flatten());

    // A file may only be attached to the caller's own project/task.
    if (parsed.data.projectId) await assertProjectOwnedBy(parsed.data.projectId, auth.id);
    if (parsed.data.taskId) await assertTaskOwnedBy(parsed.data.taskId, auth.id);

    const storageKey = `${auth.id}/${parsed.data.projectId ?? 'general'}/${randomUUID()}-${parsed.data.name}`;
    const saved = await storageService.saveText(storageKey, parsed.data.content);

    const file = await prisma.fileArtifact.create({
      data: {
        ownerId: auth.id,
        projectId: parsed.data.projectId ?? null,
        taskId: parsed.data.taskId ?? null,
        name: parsed.data.name,
        path: parsed.data.name,
        mimeType: parsed.data.mimeType ?? 'text/plain',
        sizeBytes: saved.sizeBytes,
        storageKey: saved.storageKey,
        sha256: saved.sha256,
        metadata: (parsed.data.metadata as any) ?? undefined,
      },
    });

    return reply.code(201).send({ file });
  });

  app.get('/api/v1/files/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const { id } = request.params as { id: string };
    const file = await prisma.fileArtifact.findFirst({ where: { id, ownerId: auth.id } });
    if (!file) throw notFound('File not found');
    return reply.send({ file });
  });

  app.get('/api/v1/files/:id/content', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const { id } = request.params as { id: string };
    const file = await prisma.fileArtifact.findFirst({ where: { id, ownerId: auth.id } });
    if (!file) throw notFound('File not found');
    const content = await storageService.readText(file.storageKey);
    return reply.send({ file, content });
  });
}
