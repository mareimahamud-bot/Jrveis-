import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../config/env';
import { logger } from '../monitoring/logger';

export const TASK_QUEUE_NAME = 'jarvis-tasks';

export interface TaskJobData {
  taskId: string;
  userId: string;
  projectId?: string | null;
  reason?: string;
  engine?: 'ts' | 'gerviz';
  request?: string;
}

let _queue: Queue<TaskJobData> | null = null;
let _connection: IORedis | null = null;

export function getTaskQueue(): Queue<TaskJobData> {
  if (_queue) return _queue;
  _connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });
  _connection.on('error', (err) => logger.warn({ err }, 'Task queue Redis error'));
  _queue = new Queue<TaskJobData>(TASK_QUEUE_NAME, { connection: _connection });
  return _queue;
}

export async function enqueueTask(data: TaskJobData): Promise<string | null> {
  try {
    const queue = getTaskQueue();
    const job = await queue.add('task.execute', data, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 1000,
      removeOnFail: 1000,
    });
    logger.info({ taskId: data.taskId, jobId: job.id }, 'Task enqueued');
    return job.id ?? null;
  } catch (err) {
    logger.error({ err, taskId: data.taskId }, 'Failed to enqueue task');
    return null;
  }
}

export async function closeTaskQueue(): Promise<void> {
  if (_queue) await _queue.close();
  if (_connection) await _connection.quit().catch(() => _connection?.disconnect());
  _queue = null;
  _connection = null;
}
