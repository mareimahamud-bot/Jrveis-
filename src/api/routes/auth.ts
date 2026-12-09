import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../database/prisma';
import { hashPassword, verifyPassword } from '../../security/password';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../security/jwt';
import { badRequest, unauthorized, conflict } from '../errors';
import { requireAuth } from '../auth-middleware';
import { writeAuditLog } from '../../security/audit';
import crypto from 'crypto';

const registerSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function issueSessionTokens(user: { id: string; email: string; role: string }, meta: { ip?: string; userAgent?: string }) {
  const sessionId = crypto.randomUUID();
  const accessToken = await signAccessToken({ sub: user.id, email: user.email, role: user.role, sid: sessionId });
  const refreshToken = await signRefreshToken({ sub: user.id, sid: sessionId });
  const refreshTokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + Number(process.env.JWT_REFRESH_TTL_SECONDS ?? 2592000) * 1000);

  await prisma.session.create({
    data: {
      id: sessionId,
      userId: user.id,
      refreshTokenHash,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      expiresAt,
    },
  });

  return { accessToken, refreshToken, sessionId, expiresAt };
}

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/v1/auth/register', async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid registration payload', parsed.error.flatten());

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw conflict('Email already registered');

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
        role: 'USER',
      },
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    });

    const tokens = await issueSessionTokens(user, { ip: request.ip, userAgent: request.headers['user-agent'] });

    await writeAuditLog({
      actorUserId: user.id,
      actorType: 'user',
      action: 'auth.register',
      resourceType: 'user',
      resourceId: user.id,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });

    return reply.code(201).send({
      user,
      ...tokens,
    });
  });

  app.post('/api/v1/auth/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid login payload', parsed.error.flatten());

    const email = parsed.data.email.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || user.status !== 'ACTIVE') throw unauthorized('Invalid email or password');

    const ok = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!ok) {
      await writeAuditLog({
        actorUserId: user.id,
        actorType: 'user',
        action: 'auth.login.failed',
        resourceType: 'user',
        resourceId: user.id,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
        severity: 'warn',
      });
      throw unauthorized('Invalid email or password');
    }

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const tokens = await issueSessionTokens(user, { ip: request.ip, userAgent: request.headers['user-agent'] });

    await writeAuditLog({
      actorUserId: user.id,
      actorType: 'user',
      action: 'auth.login',
      resourceType: 'user',
      resourceId: user.id,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });

    return reply.send({
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      ...tokens,
    });
  });

  app.post('/api/v1/auth/refresh', async (request, reply) => {
    const parsed = refreshSchema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid refresh payload', parsed.error.flatten());

    let payload;
    try {
      payload = await verifyRefreshToken(parsed.data.refreshToken);
    } catch {
      throw unauthorized('Invalid or expired refresh token');
    }

    const session = await prisma.session.findUnique({ where: { id: payload.sid } });
    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw unauthorized('Session is not active');
    }

    const incomingHash = hashToken(parsed.data.refreshToken);
    if (incomingHash !== session.refreshTokenHash) {
      // Possible token reuse. Revoke session.
      await prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
      await writeAuditLog({
        actorUserId: session.userId,
        actorType: 'system',
        action: 'auth.refresh.reuse_detected',
        resourceType: 'session',
        resourceId: session.id,
        severity: 'security',
      });
      throw unauthorized('Refresh token is no longer valid');
    }

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user || user.status !== 'ACTIVE') throw unauthorized('User is not active');

    // Rotate refresh token
    const newAccessToken = await signAccessToken({ sub: user.id, email: user.email, role: user.role, sid: session.id });
    const newRefreshToken = await signRefreshToken({ sub: user.id, sid: session.id });
    const newHash = hashToken(newRefreshToken);
    const newExpiresAt = new Date(Date.now() + Number(process.env.JWT_REFRESH_TTL_SECONDS ?? 2592000) * 1000);

    await prisma.session.update({
      where: { id: session.id },
      data: { refreshTokenHash: newHash, expiresAt: newExpiresAt, lastUsedAt: new Date(), ipAddress: request.ip, userAgent: request.headers['user-agent'] },
    });

    return reply.send({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      sessionId: session.id,
      expiresAt: newExpiresAt,
    });
  });

  app.post('/api/v1/auth/logout', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    await prisma.session.update({ where: { id: auth.sessionId }, data: { revokedAt: new Date() } });
    await writeAuditLog({
      actorUserId: auth.id,
      actorType: 'user',
      action: 'auth.logout',
      resourceType: 'session',
      resourceId: auth.sessionId,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });
    return reply.send({ ok: true });
  });

  app.get('/api/v1/auth/me', { preHandler: [requireAuth] }, async (request, reply) => {
    const auth = request.authUser!;
    const user = await prisma.user.findUnique({
      where: { id: auth.id },
      select: { id: true, email: true, name: true, role: true, status: true, locale: true, timezone: true, createdAt: true, lastLoginAt: true },
    });
    return reply.send({ user });
  });
}
