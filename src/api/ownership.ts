import { prisma } from '../database/prisma';
import { notFound } from './errors';

/**
 * Ownership guards for user-scoped resources.
 *
 * Several routes accept foreign keys (projectId / taskId / conversationId) in
 * the request body. Without these checks, any authenticated user could read or
 * mutate another user's project, task, or conversation by guessing its UUID.
 * These helpers enforce "belongs to the caller" and throw 404 (not 403) so
 * the existence of another user's resource is not leaked.
 */

export async function assertProjectOwnedBy(projectId: string, userId: string): Promise<{ id: string }> {
  const project = await prisma.project.findFirst({
    where: { id: projectId, ownerId: userId },
    select: { id: true },
  });
  if (!project) throw notFound('Project not found');
  return project;
}

export async function assertTaskOwnedBy(taskId: string, userId: string): Promise<{ id: string }> {
  const task = await prisma.task.findFirst({
    where: { id: taskId, createdById: userId },
    select: { id: true },
  });
  if (!task) throw notFound('Task not found');
  return task;
}

export async function assertConversationOwnedBy(conversationId: string, userId: string): Promise<{ id: string }> {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, userId },
    select: { id: true },
  });
  if (!conversation) throw notFound('Conversation not found');
  return conversation;
}
