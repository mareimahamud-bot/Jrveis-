import { EventEmitter } from 'events';
import { redis } from '../queues/redis';
import { logger } from './logger';

export const REALTIME_CHANNEL = 'jarvis:realtime';

export type RealtimeEventType =
  | 'task.created'
  | 'task.started'
  | 'task.progress'
  | 'task.waiting_approval'
  | 'task.completed'
  | 'task.failed'
  | 'agent.assigned'
  | 'agent.completed'
  | 'file.created'
  | 'tool.connection_required'
  | 'voice.transcription.partial'
  | 'voice.transcription.completed'
  | 'voice.response.ready'
  | 'notification.created';

export interface RealtimeEvent<T = unknown> {
  type: RealtimeEventType;
  timestamp: string;
  origin: string;
  userId?: string;
  projectId?: string;
  taskId?: string;
  payload: T;
}

const LOCAL_ORIGIN = `api-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;

class EventBus extends EventEmitter {
  publish<T>(event: RealtimeEvent<T>): void {
    this.emit('event', event);
    this.emit(event.type, event);
    // Best-effort cross-process publish. Never throw from publish.
    redis
      .publish(REALTIME_CHANNEL, JSON.stringify(event))
      .catch((err) => logger.warn({ err, type: event.type }, 'Failed to publish realtime event to Redis'));
  }
}

export const eventBus = new EventBus();
export const EVENT_ORIGIN = LOCAL_ORIGIN;

export function makeEvent<T>(type: RealtimeEventType, payload: T, scope?: { userId?: string; projectId?: string; taskId?: string }): RealtimeEvent<T> {
  return {
    type,
    timestamp: new Date().toISOString(),
    origin: LOCAL_ORIGIN,
    ...scope,
    payload,
  };
}
