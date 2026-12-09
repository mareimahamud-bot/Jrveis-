import { describe, it, expect } from 'vitest';
import { canTransition, assertTransition, isTerminal, TASK_STATUSES } from '../../src/workflows/task-state-machine';

describe('task state machine', () => {
  it('allows valid transitions', () => {
    expect(canTransition('CREATED', 'PLANNING')).toBe(true);
    expect(canTransition('PLANNING', 'QUEUED')).toBe(true);
    expect(canTransition('QUEUED', 'RUNNING')).toBe(true);
    expect(canTransition('RUNNING', 'COMPLETED')).toBe(true);
    expect(canTransition('RUNNING', 'FAILED')).toBe(true);
    expect(canTransition('RUNNING', 'WAITING_FOR_APPROVAL')).toBe(true);
  });

  it('rejects invalid transitions', () => {
    expect(canTransition('COMPLETED', 'RUNNING')).toBe(false);
    expect(canTransition('CANCELLED', 'QUEUED')).toBe(false);
    expect(canTransition('CREATED', 'COMPLETED')).toBe(false);
  });

  it('assertTransition throws on invalid transition', () => {
    expect(() => assertTransition('COMPLETED', 'RUNNING')).toThrow(/Invalid task transition/);
  });

  it('identifies terminal states', () => {
    expect(isTerminal('COMPLETED')).toBe(true);
    expect(isTerminal('CANCELLED')).toBe(true);
    expect(isTerminal('FAILED')).toBe(false);
    expect(isTerminal('RUNNING')).toBe(false);
  });

  it('exposes all statuses', () => {
    expect(TASK_STATUSES).toContain('CREATED');
    expect(TASK_STATUSES).toContain('COMPLETED');
    expect(TASK_STATUSES.length).toBe(10);
  });
});
