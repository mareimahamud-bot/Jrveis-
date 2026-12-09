import { FastifyInstance } from 'fastify';
import { requireAuth } from '../auth-middleware';
import { prisma } from '../../database/prisma';

export async function notificationRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/notifications', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const notifications = await prisma.notification.findMany({
      where: { userId: auth.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return reply.send({ notifications });
  });

  app.post('/api/v1/notifications/:id/read', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const { id } = request.params as { id: string };
    await prisma.notification.updateMany({ where: { id, userId: auth.id }, data: { readAt: new Date() } });
    return reply.send({ ok: true });
  });
}
