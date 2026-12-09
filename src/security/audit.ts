import { prisma } from '../database/prisma';
import { logger } from '../monitoring/logger';

export interface AuditInput {
  actorUserId?: string | null;
  actorType: 'user' | 'admin' | 'system' | 'jarvis' | 'agent';
  action: string;
  resourceType?: string;
  resourceId?: string;
  ipAddress?: string;
  userAgent?: string;
  severity?: 'info' | 'warn' | 'error' | 'security';
  metadata?: unknown;
}

export async function writeAuditLog(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorUserId: input.actorUserId ?? null,
        actorType: input.actorType,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
        severity: input.severity ?? 'info',
        metadata: (input.metadata as any) ?? undefined,
      },
    });
  } catch (err) {
    // Audit logging must never break the main flow, but it must be visible.
    logger.error({ err, action: input.action }, 'Failed to write audit log');
  }
}
