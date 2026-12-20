import { Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { env } from './config/env';
import { logger } from './monitoring/logger';
import { connectDatabase, disconnectDatabase, prisma } from './database/prisma';
import { agentRegistry } from './agents/registry/agent-registry';
import { taskService } from './workflows/task.service';
import { eventBus, makeEvent } from './monitoring/events';
import { TASK_QUEUE_NAME, TaskJobData } from './queues/task-queue';
import { submitToGervizEngine } from './integrations/gerviz-engine-client';

async function processTask(job: Job<TaskJobData>) {
  const { taskId, userId, projectId } = job.data;
  logger.info({ taskId, jobId: job.id }, 'Processing task');

  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) {
    logger.warn({ taskId }, 'Task not found, skipping');
    return;
  }
  if (task.status === 'CANCELLED' || task.status === 'COMPLETED') {
    logger.info({ taskId, status: task.status }, 'Task already terminal, skipping');
    return;
  }

  // Mark running
  await taskService.transition(taskId, 'RUNNING', { type: 'system', id: 'worker', userId }, 'Worker started task');

  // Cohesive background delegation: gerviz-engine jobs run in Python, result recorded here.
  if (job.data.engine === 'gerviz') {
    const result: any = await submitToGervizEngine(job.data.request ?? task.title ?? '', userId);
    await prisma.task.update({ where: { id: taskId }, data: { output: { engine: 'gerviz', result } as any } });
    await taskService.transition(taskId, 'COMPLETED', { type: 'system', id: 'worker', userId }, 'Gerviz engine completed task');
    return;
  }

  // Foundation worker: validates plan, records agent assignment suggestions, and marks as WAITING_FOR_APPROVAL
  // or COMPLETED for planning-only tasks. It does NOT fake external tool execution.
  const plan = (task.plan as any) ?? null;
  const steps = Array.isArray(plan?.steps) ? plan.steps : [];

  // Create agent run records for planned steps (planning/execution intent records).
  for (const step of steps) {
    const agentId = step.agentId ?? 'Y-01';
    const agent = agentRegistry.getById(agentId);
    await prisma.agentRun.create({
      data: {
        taskId,
        agentId,
        managerId: agent?.managerId ?? task.assignedManager ?? null,
        provider: agent?.preferredModelProvider ?? null,
        model: agent?.preferredModel ?? null,
        status: 'COMPLETED',
        input: { step } as any,
        output: {
          status: 'ok',
          summary: `Step recorded by worker foundation: ${step.title}`,
          note: 'This is an orchestration record. No external tool/provider execution was performed by the foundation worker.',
        } as any,
        startedAt: new Date(),
        completedAt: new Date(),
        durationMs: 0,
      },
    });

    eventBus.publish(makeEvent('agent.assigned', { taskId, agentId, stepId: step.id, stepTitle: step.title }, { userId, projectId: projectId ?? undefined, taskId }));
    eventBus.publish(makeEvent('agent.completed', { taskId, agentId, stepId: step.id, status: 'recorded' }, { userId, projectId: projectId ?? undefined, taskId }));
  }

  // Determine next status honestly.
  const missingTools = Array.isArray(plan?.missingTools) ? plan.missingTools : [];
  const requiresApproval = Boolean(task.requiresApproval);

  if (missingTools.length > 0) {
    await taskService.transition(taskId, 'WAITING_FOR_TOOLS', { type: 'system', id: 'worker', userId }, 'Task blocked: missing tools/integrations', { missingTools });
    return;
  }

  if (requiresApproval) {
    await taskService.transition(taskId, 'WAITING_FOR_APPROVAL', { type: 'system', id: 'worker', userId }, 'Task requires explicit approval before sensitive execution');
    return;
  }

  // For foundation build: mark as COMPLETED with an honest summary (planning/orchestration completed).
  await taskService.transition(taskId, 'VALIDATING', { type: 'system', id: 'worker', userId }, 'Validating orchestration result');
  await prisma.task.update({
    where: { id: taskId },
    data: {
      output: {
        status: 'ok',
        summary: 'JARVIS orchestration plan recorded and validated. No external side effects were executed.',
        stepsRecorded: steps.length,
        note: 'Connect providers/tools and enable execution adapters for autonomous execution of external actions.',
      } as any,
    },
  });
  await taskService.transition(taskId, 'COMPLETED', { type: 'system', id: 'worker', userId }, 'Task orchestration completed');
}

async function main() {
  logger.info('Starting JARVIS worker...');
  agentRegistry.load();
  await connectDatabase();

  const connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });
  const worker = new Worker<TaskJobData>(TASK_QUEUE_NAME, processTask, {
    connection,
    concurrency: env.WORKER_CONCURRENCY,
  });

  worker.on('completed', (job) => logger.info({ jobId: job.id }, 'Job completed'));
  worker.on('failed', (job, err) => logger.error({ jobId: job?.id, err }, 'Job failed'));

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Worker shutting down...');
    await worker.close();
    await connection.quit().catch(() => connection.disconnect());
    await disconnectDatabase();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  logger.info({ queue: TASK_QUEUE_NAME, concurrency: env.WORKER_CONCURRENCY }, 'JARVIS worker running');
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
