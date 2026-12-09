import { prisma } from '../database/prisma';
import { notFound, badRequest } from '../api/errors';
import { assertTransition } from './task-state-machine';
import { TaskStatus, Prisma } from '@prisma/client';
import { eventBus, makeEvent } from '../monitoring/events';
import { writeAuditLog } from '../security/audit';
import { enqueueTask } from '../queues/task-queue';
import { notifyUser } from '../notifications/notification.service';
import { logger } from '../monitoring/logger';

export class TaskService {
  async create(input: {
    userId: string;
    projectId?: string;
    conversationId?: string;
    parentTaskId?: string;
    title: string;
    description: string;
    priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
    assignedManager?: string;
    assignedAgentId?: string;
    plan?: unknown;
    input?: unknown;
    requiresApproval?: boolean;
    idempotencyKey?: string;
  }) {
    // Idempotent creation: if the caller retries with the same key, return the
    // original task instead of creating a duplicate. Scoped per user so keys
    // never collide across users. (No DB unique constraint yet; two concurrent
    // requests with the same key could both insert — the key is a retry guard,
    // not a hard uniqueness guarantee.)
    if (input.idempotencyKey) {
      const existing = await prisma.task.findFirst({
        where: { createdById: input.userId, idempotencyKey: input.idempotencyKey },
        orderBy: { createdAt: 'asc' },
      });
      if (existing) return existing;
    }

    const task = await prisma.task.create({
      data: {
        createdById: input.userId,
        projectId: input.projectId ?? null,
        conversationId: input.conversationId ?? null,
        parentTaskId: input.parentTaskId ?? null,
        title: input.title,
        description: input.description,
        priority: input.priority ?? 'NORMAL',
        assignedManager: input.assignedManager,
        assignedAgentId: input.assignedAgentId,
        plan: (input.plan as any) ?? undefined,
        input: (input.input as any) ?? undefined,
        requiresApproval: input.requiresApproval ?? false,
        idempotencyKey: input.idempotencyKey ?? null,
        status: 'CREATED',
      },
    });

    await this.recordEvent(task.id, task.projectId, 'task.created', 'system', null, 'Task created', { title: task.title });
    eventBus.publish(makeEvent('task.created', { taskId: task.id, title: task.title, status: task.status }, { userId: input.userId, projectId: task.projectId ?? undefined, taskId: task.id }));
    return task;
  }

  async getForUser(taskId: string, userId: string) {
    const task = await prisma.task.findFirst({
      where: { id: taskId, createdById: userId },
      include: {
        children: { orderBy: { createdAt: 'asc' } },
        dependencies: true,
        dependents: true,
        runs: { orderBy: { createdAt: 'desc' }, take: 20 },
        events: { orderBy: { createdAt: 'desc' }, take: 50 },
        approvals: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!task) throw notFound('Task not found');
    return task;
  }

  async listForUser(userId: string, filters?: { projectId?: string; status?: TaskStatus; limit?: number }) {
    return prisma.task.findMany({
      where: {
        createdById: userId,
        projectId: filters?.projectId,
        status: filters?.status,
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(filters?.limit ?? 50, 200),
    });
  }

  async transition(taskId: string, to: TaskStatus, actor: { type: string; id?: string; userId?: string }, message?: string, payload?: unknown) {
    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (!task) throw notFound('Task not found');
    assertTransition(task.status, to);

    const data: Prisma.TaskUpdateInput = { status: to };
    if (to === 'RUNNING' && !task.startedAt) data.startedAt = new Date();
    if (to === 'COMPLETED' || to === 'FAILED' || to === 'CANCELLED') data.completedAt = new Date();

    const updated = await prisma.task.update({ where: { id: taskId }, data });
    await this.recordEvent(taskId, task.projectId, `task.${to.toLowerCase()}`, actor.type, actor.id ?? null, message ?? `Task transitioned to ${to}`, payload);

    const eventType = this.statusToEvent(to);
    if (eventType) {
      eventBus.publish(makeEvent(eventType, { taskId, status: to, message }, { userId: actor.userId ?? task.createdById, projectId: task.projectId ?? undefined, taskId }));
    }

    // Notify the task owner when the task reaches a state that needs their
    // attention (done, failed, blocked, or waiting on their approval).
    if (to === 'COMPLETED' || to === 'FAILED' || to === 'WAITING_FOR_APPROVAL' || to === 'WAITING_FOR_TOOLS') {
      const type = to === 'WAITING_FOR_APPROVAL' ? 'APPROVAL' : 'TASK';
      const title =
        to === 'COMPLETED'
          ? `Task completed: ${task.title}`
          : to === 'FAILED'
            ? `Task failed: ${task.title}`
            : to === 'WAITING_FOR_APPROVAL'
              ? `Task waiting for your approval: ${task.title}`
              : `Task blocked (missing tools): ${task.title}`;
      await notifyUser({
        userId: task.createdById,
        type,
        title,
        body: message ?? `Task "${task.title}" moved to ${to}.`,
        data: { taskId, status: to },
      });
    }

    // When a task becomes QUEUED, enqueue it for the worker.
    if (to === 'QUEUED') {
      enqueueTask({ taskId, userId: actor.userId ?? task.createdById, projectId: task.projectId, reason: message }).catch((err) => {
        logger.error({ err, taskId }, 'Failed to enqueue task after transition');
      });
    }

    return updated;
  }

  async addDependency(taskId: string, dependsOnTaskId: string) {
    if (taskId === dependsOnTaskId) throw badRequest('Task cannot depend on itself');
    return prisma.taskDependency.create({ data: { taskId, dependsOnTaskId } });
  }

  async recordEvent(taskId: string | null, projectId: string | null, type: string, actorType: string, actorId: string | null, message?: string, payload?: unknown) {
    return prisma.taskEvent.create({
      data: {
        taskId,
        projectId,
        type,
        actorType,
        actorId,
        message,
        payload: (payload as any) ?? undefined,
      },
    });
  }

  async cancel(taskId: string, userId: string) {
    const task = await this.getForUser(taskId, userId);
    if (task.status === 'COMPLETED' || task.status === 'CANCELLED') {
      throw badRequest(`Task is already ${task.status}`);
    }
    const updated = await this.transition(taskId, 'CANCELLED', { type: 'user', id: userId, userId }, 'Cancelled by user');
    await writeAuditLog({ actorUserId: userId, actorType: 'user', action: 'task.cancelled', resourceType: 'task', resourceId: taskId });
    return updated;
  }

  private statusToEvent(status: TaskStatus) {
    const map: Partial<Record<TaskStatus, any>> = {
      RUNNING: 'task.started',
      COMPLETED: 'task.completed',
      FAILED: 'task.failed',
      WAITING_FOR_APPROVAL: 'task.waiting_approval',
    };
    return map[status] as any;
  }
}

export const taskService = new TaskService();
