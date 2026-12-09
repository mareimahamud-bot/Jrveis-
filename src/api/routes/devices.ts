import { FastifyInstance } from 'fastify';
import { requireAuth } from '../auth-middleware';
import { prisma } from '../../database/prisma';
import { z } from 'zod';
import { badRequest, notFound } from '../errors';
import { writeAuditLog } from '../../security/audit';
import { env } from '../../config/env';

export async function deviceRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/devices', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const devices = await prisma.deviceRegistration.findMany({ where: { userId: auth.id }, orderBy: { updatedAt: 'desc' } });
    return reply.send({ devices, gatewayEnabled: env.DEVICE_GATEWAY_ENABLED });
  });

  app.post('/api/v1/devices/register', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    if (!env.DEVICE_GATEWAY_ENABLED) throw badRequest('Device gateway is disabled');

    const schema = z.object({
      deviceName: z.string().min(1).max(200),
      platform: z.enum(['android', 'desktop', 'web']),
      deviceType: z.string().optional(),
      fingerprint: z.string().optional(),
      publicKey: z.string().optional(),
      capabilities: z.record(z.any()).optional(),
      metadata: z.record(z.any()).optional(),
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid device registration payload', parsed.error.flatten());

    const device = await prisma.deviceRegistration.create({
      data: {
        userId: auth.id,
        deviceName: parsed.data.deviceName,
        platform: parsed.data.platform,
        deviceType: parsed.data.deviceType,
        fingerprint: parsed.data.fingerprint,
        publicKey: parsed.data.publicKey,
        capabilities: (parsed.data.capabilities as any) ?? undefined,
        metadata: (parsed.data.metadata as any) ?? undefined,
        status: 'REGISTERED',
        lastSeenAt: new Date(),
      },
    });

    await writeAuditLog({ actorUserId: auth.id, actorType: 'user', action: 'device.registered', resourceType: 'device', resourceId: device.id, metadata: { platform: device.platform } });
    return reply.code(201).send({ device });
  });

  app.post('/api/v1/devices/:id/heartbeat', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const { id } = request.params as { id: string };
    const device = await prisma.deviceRegistration.findFirst({ where: { id, userId: auth.id } });
    if (!device) throw notFound('Device not found');
    const updated = await prisma.deviceRegistration.update({ where: { id }, data: { lastSeenAt: new Date(), status: device.status === 'REGISTERED' ? 'ACTIVE' : device.status } });
    return reply.send({ device: updated });
  });

  app.post('/api/v1/devices/:id/revoke', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const { id } = request.params as { id: string };
    const device = await prisma.deviceRegistration.findFirst({ where: { id, userId: auth.id } });
    if (!device) throw notFound('Device not found');
    const updated = await prisma.deviceRegistration.update({ where: { id }, data: { status: 'REVOKED' } });
    await writeAuditLog({ actorUserId: auth.id, actorType: 'user', action: 'device.revoked', resourceType: 'device', resourceId: id });
    return reply.send({ device: updated });
  });

  // Device command endpoint - creates an approval-gated command record, does NOT execute on device.
  app.post('/api/v1/devices/:id/commands', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const { id } = request.params as { id: string };
    const device = await prisma.deviceRegistration.findFirst({ where: { id, userId: auth.id } });
    if (!device) throw notFound('Device not found');
    if (device.status !== 'ACTIVE' && device.status !== 'REGISTERED') throw badRequest('Device is not active');

    const schema = z.object({
      command: z.string().min(1).max(200),
      payload: z.record(z.any()).optional(),
      requireApproval: z.boolean().default(true),
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid command payload', parsed.error.flatten());

    // Never execute device commands directly from backend. Record and gate.
    const approval = await prisma.approval.create({
      data: {
        requestedForId: auth.id,
        type: 'DEVICE_ACTION',
        title: `Device command: ${parsed.data.command}`,
        description: `Requested command for device ${device.deviceName} (${device.id}). Backend does not execute device actions directly; the Android client must execute only after approval and within granted permissions.`,
        actionPayload: { deviceId: device.id, command: parsed.data.command, payload: parsed.data.payload ?? {} } as any,
      },
    });

    await writeAuditLog({ actorUserId: auth.id, actorType: 'user', action: 'device.command.requested', resourceType: 'device', resourceId: device.id, metadata: { command: parsed.data.command, approvalId: approval.id } });

    return reply.status(202).send({
      status: 'pending_approval',
      approval,
      note: 'Device commands require explicit approval and must be executed by the registered Android client using official Android APIs/permissions. The backend does not control the device directly.',
    });
  });
}
