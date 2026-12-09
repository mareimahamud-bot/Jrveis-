import { describe, it, expect } from 'vitest';
import { makeEvent, REALTIME_CHANNEL } from '../../src/monitoring/events';

describe('realtime events (makeEvent)', () => {
  it('builds a well-formed event with timestamp and origin', () => {
    const event = makeEvent('task.created', { taskId: 't-1', title: 'Demo' }, { userId: 'u-1', projectId: 'p-1', taskId: 't-1' });
    expect(event.type).toBe('task.created');
    expect(event.userId).toBe('u-1');
    expect(event.projectId).toBe('p-1');
    expect(event.taskId).toBe('t-1');
    expect(event.payload).toEqual({ taskId: 't-1', title: 'Demo' });
    expect(typeof event.timestamp).toBe('string');
    expect(event.origin.length).toBeGreaterThan(0);
    expect(new Date(event.timestamp).getTime()).not.toBeNaN();
  });

  it('works without a scope', () => {
    const event = makeEvent('file.created', { fileId: 'f-1' });
    expect(event.type).toBe('file.created');
    expect(event.userId).toBeUndefined();
    expect(event.payload).toEqual({ fileId: 'f-1' });
  });

  it('uses a stable realtime channel name', () => {
    expect(REALTIME_CHANNEL).toBe('jarvis:realtime');
  });
});
