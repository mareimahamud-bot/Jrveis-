import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../auth-middleware';
import { prisma } from '../../database/prisma';
import { badRequest, notFound } from '../errors';

const createProjectSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  metadata: z.record(z.any()).optional(),
});

// PATCH accepts the create fields plus status, so a project can be archived,
// completed, or failed — the ProjectStatus enum existed in the schema but the
// API never exposed it.
const patchProjectSchema = createProjectSchema.partial().extend({
  status: z.enum(['ACTIVE', 'ARCHIVED', 'COMPLETED', 'FAILED']).optional(),
});

export async function projectRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/v1/projects', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const parsed = createProjectSchema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid project payload', parsed.error.flatten());
    const project = await prisma.project.create({
      data: {
        ownerId: auth.id,
        name: parsed.data.name,
        description: parsed.data.description,
        metadata: (parsed.data.metadata as any) ?? undefined,
      },
    });
    return reply.code(201).send({ project });
  });

  app.get('/api/v1/projects', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const projects = await prisma.project.findMany({ where: { ownerId: auth.id }, orderBy: { updatedAt: 'desc' }, take: 100 });
    return reply.send({ projects });
  });

  app.get('/api/v1/projects/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const { id } = request.params as { id: string };
    const project = await prisma.project.findFirst({ where: { id, ownerId: auth.id }, include: { tasks: { orderBy: { createdAt: 'desc' }, take: 50 } } });
    if (!project) throw notFound('Project not found');
    return reply.send({ project });
  });

  app.patch('/api/v1/projects/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const { id } = request.params as { id: string };
    const parsed = patchProjectSchema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid project payload', parsed.error.flatten());
    const existing = await prisma.project.findFirst({ where: { id, ownerId: auth.id } });
    if (!existing) throw notFound('Project not found');
    const project = await prisma.project.update({ where: { id }, data: { ...parsed.data, metadata: (parsed.data.metadata as any) ?? undefined } });
    return reply.send({ project });
  });
}
