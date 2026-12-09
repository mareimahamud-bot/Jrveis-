import { TaskStatus } from '@prisma/client';

const transitions: Record<TaskStatus, TaskStatus[]> = {
  CREATED: [TaskStatus.PLANNING, TaskStatus.QUEUED, TaskStatus.CANCELLED, TaskStatus.FAILED],
  PLANNING: [TaskStatus.WAITING_FOR_TOOLS, TaskStatus.WAITING_FOR_APPROVAL, TaskStatus.QUEUED, TaskStatus.FAILED, TaskStatus.CANCELLED],
  WAITING_FOR_TOOLS: [TaskStatus.PLANNING, TaskStatus.QUEUED, TaskStatus.CANCELLED, TaskStatus.FAILED],
  WAITING_FOR_APPROVAL: [TaskStatus.QUEUED, TaskStatus.PLANNING, TaskStatus.CANCELLED, TaskStatus.FAILED],
  QUEUED: [TaskStatus.RUNNING, TaskStatus.CANCELLED, TaskStatus.FAILED],
  RUNNING: [TaskStatus.VALIDATING, TaskStatus.COMPLETED, TaskStatus.FAILED, TaskStatus.CANCELLED, TaskStatus.WAITING_FOR_APPROVAL, TaskStatus.WAITING_FOR_TOOLS],
  VALIDATING: [TaskStatus.COMPLETED, TaskStatus.FAILED, TaskStatus.QUEUED],
  COMPLETED: [],
  FAILED: [TaskStatus.QUEUED, TaskStatus.PLANNING], // allow retry/replan
  CANCELLED: [],
};

export function canTransition(from: TaskStatus, to: TaskStatus): boolean {
  return transitions[from].includes(to);
}

export function assertTransition(from: TaskStatus, to: TaskStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(`Invalid task transition: ${from} -> ${to}`);
  }
}

export function isTerminal(status: TaskStatus): boolean {
  return status === TaskStatus.COMPLETED || status === TaskStatus.CANCELLED;
}

export function isActive(status: TaskStatus): boolean {
  return !isTerminal(status) && status !== TaskStatus.FAILED;
}

export const TASK_STATUSES = Object.keys(transitions) as TaskStatus[];
