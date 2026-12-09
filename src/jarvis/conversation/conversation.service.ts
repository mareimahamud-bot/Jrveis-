import { prisma } from '../../database/prisma';
import { notFound } from '../../api/errors';

export class ConversationService {
  async createConversation(userId: string, projectId?: string, title?: string) {
    return prisma.conversation.create({
      data: {
        userId,
        projectId: projectId ?? null,
        title: title ?? null,
      },
    });
  }

  async getConversationForUser(conversationId: string, userId: string) {
    const convo = await prisma.conversation.findFirst({
      where: { id: conversationId, userId },
      include: {
        messages: { orderBy: { createdAt: 'asc' }, take: 200 },
      },
    });
    if (!convo) throw notFound('Conversation not found');
    return convo;
  }

  async listConversations(userId: string, limit = 50) {
    return prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: Math.min(limit, 200),
      include: { messages: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });
  }

  async addMessage(input: {
    conversationId: string;
    role: 'user' | 'assistant' | 'system' | 'tool';
    content: string;
    modality?: string;
    contentJson?: unknown;
    metadata?: unknown;
  }) {
    const msg = await prisma.message.create({
      data: {
        conversationId: input.conversationId,
        role: input.role,
        content: input.content,
        modality: input.modality ?? 'text',
        contentJson: (input.contentJson as any) ?? undefined,
        metadata: (input.metadata as any) ?? undefined,
      },
    });
    await prisma.conversation.update({ where: { id: input.conversationId }, data: { updatedAt: new Date() } });
    return msg;
  }

  async getRecentMessages(conversationId: string, limit = 20) {
    const msgs = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return msgs.reverse();
  }
}

export const conversationService = new ConversationService();
