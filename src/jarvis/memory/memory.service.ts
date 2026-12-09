import { prisma } from '../../database/prisma';
import { MemoryScope } from '@prisma/client';

export interface MemoryWriteInput {
  userId?: string;
  projectId?: string;
  agentId?: string;
  scope: MemoryScope;
  key: string;
  value: unknown;
  source?: string;
  confidence?: number;
  expiresAt?: Date;
}

/**
 * MemoryService (Phase 2 foundation).
 * - Stores structured memory in PostgreSQL.
 * - Enforces scope fields.
 * - Semantic/vector retrieval can be added later via pgvector (see docs).
 */
export class MemoryService {
  async put(input: MemoryWriteInput) {
    this.validateScope(input);
    // Upsert by (scope + owner + key) semantics: find existing then update/create.
    const existing = await prisma.memoryItem.findFirst({
      where: {
        scope: input.scope,
        userId: input.userId ?? null,
        projectId: input.projectId ?? null,
        agentId: input.agentId ?? null,
        key: input.key,
      },
    });

    if (existing) {
      return prisma.memoryItem.update({
        where: { id: existing.id },
        data: {
          value: input.value as any,
          source: input.source,
          confidence: input.confidence,
          expiresAt: input.expiresAt,
        },
      });
    }

    return prisma.memoryItem.create({
      data: {
        userId: input.userId ?? null,
        projectId: input.projectId ?? null,
        agentId: input.agentId ?? null,
        scope: input.scope,
        key: input.key,
        value: input.value as any,
        source: input.source,
        confidence: input.confidence,
        expiresAt: input.expiresAt,
      },
    });
  }

  async get(input: { scope: MemoryScope; userId?: string; projectId?: string; agentId?: string; key: string }) {
    return prisma.memoryItem.findFirst({
      where: {
        scope: input.scope,
        userId: input.userId ?? null,
        projectId: input.projectId ?? null,
        agentId: input.agentId ?? null,
        key: input.key,
      },
    });
  }

  async list(input: { scope: MemoryScope; userId?: string; projectId?: string; agentId?: string; limit?: number }) {
    return prisma.memoryItem.findMany({
      where: {
        scope: input.scope,
        userId: input.userId ?? undefined,
        projectId: input.projectId ?? undefined,
        agentId: input.agentId ?? undefined,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: { updatedAt: 'desc' },
      take: Math.min(input.limit ?? 50, 200),
    });
  }

  private validateScope(input: MemoryWriteInput): void {
    if (input.scope === 'USER' && !input.userId) throw new Error('USER memory requires userId');
    if (input.scope === 'PROJECT' && !input.projectId) throw new Error('PROJECT memory requires projectId');
    if (input.scope === 'AGENT' && !input.agentId) throw new Error('AGENT memory requires agentId');
  }
}

export const memoryService = new MemoryService();
