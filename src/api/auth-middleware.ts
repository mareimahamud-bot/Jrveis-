import { FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '../database/prisma';
import { verifyAccessToken, AccessTokenPayload } from '../security/jwt';
import { unauthorized, forbidden } from './errors';
import { UserRole } from '@prisma/client';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  sessionId: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthUser;
  }
}

export async function requireAuth(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  const header = request.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw unauthorized('Missing bearer token');
  }
  const token = header.slice('Bearer '.length).trim();
  let payload: AccessTokenPayload;
  try {
    payload = await verifyAccessToken(token);
  } catch {
    throw unauthorized('Invalid or expired access token');
  }

  // Verify session is still active (supports revocation).
  const session = await prisma.session.findUnique({ where: { id: payload.sid } });
  if (!session || session.revokedAt || session.expiresAt < new Date() || session.userId !== payload.sub) {
    throw unauthorized('Session is not active');
  }

  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user || user.status !== 'ACTIVE') {
    throw unauthorized('User is not active');
  }

  request.authUser = {
    id: user.id,
    email: user.email,
    role: user.role,
    sessionId: session.id,
  };
}

export function requireRoles(roles: UserRole[]) {
  return async function roleGuard(request: FastifyRequest): Promise<void> {
    if (!request.authUser) {
      throw unauthorized('Authentication required');
    }
    if (!roles.includes(request.authUser.role)) {
      throw forbidden('Insufficient role permissions');
    }
  };
}
