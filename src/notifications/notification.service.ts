import { prisma } from '../database/prisma';
import { eventBus, makeEvent } from '../monitoring/events';
import { logger } from '../monitoring/logger';

/** Mirrors the NotificationType enum in prisma/schema.prisma. Kept as a plain
 * string union (instead of importing the enum from @prisma/client) so this
 * module stays usable even before the Prisma client is generated. */
export type NotificationKind = 'INFO' | 'WARNING' | 'ERROR' | 'TASK' | 'APPROVAL' | 'TOOL' | 'SECURITY';

/**
 * Notification service (core).
 *
 * The Notification model and the read endpoints (GET /api/v1/notifications,
 * POST /api/v1/notifications/:id/read) existed, but nothing in the codebase
 * ever created a notification — the feature was read-only. This service is
 * the write side: it persists the row and forwards a `notification.created`
 * realtime event. It is best-effort by design: a notification failure must
 * never break the task/approval flow that triggered it.
 */
export async function notifyUser(input: {
  userId: string;
  type: NotificationKind;
  title: string;
  body: string;
  data?: unknown;
}): Promise<void> {
  try {
    const notification = await prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body,
        data: (input.data as any) ?? undefined,
      },
    });
    eventBus.publish(
      makeEvent(
        'notification.created',
        { notificationId: notification.id, title: input.title, type: input.type },
        { userId: input.userId },
      ),
    );
  } catch (err) {
    logger.warn({ err, userId: input.userId, type: input.type }, 'Failed to create notification');
  }
}
