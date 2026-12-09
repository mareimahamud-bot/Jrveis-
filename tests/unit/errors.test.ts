import { describe, it, expect } from 'vitest';
import { AppError, notFound, badRequest, unauthorized, forbidden, conflict, serviceUnavailable } from '../../src/api/errors';

describe('AppError helpers', () => {
  it('notFound carries 404 / NOT_FOUND', () => {
    const err = notFound('Task not found');
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(404);
    expect(err.code).toBe('NOT_FOUND');
    expect(err.message).toBe('Task not found');
    expect(err.expose).toBe(true);
  });

  it('badRequest carries 400 / BAD_REQUEST', () => {
    const err = badRequest('Invalid payload', { field: 'title' });
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe('BAD_REQUEST');
    expect(err.details).toEqual({ field: 'title' });
  });

  it('unauthorized carries 401 / UNAUTHORIZED', () => {
    expect(unauthorized().statusCode).toBe(401);
    expect(unauthorized().code).toBe('UNAUTHORIZED');
  });

  it('forbidden carries 403 / FORBIDDEN', () => {
    expect(forbidden().statusCode).toBe(403);
    expect(forbidden().code).toBe('FORBIDDEN');
  });

  it('conflict carries 409 / CONFLICT', () => {
    expect(conflict().statusCode).toBe(409);
    expect(conflict().code).toBe('CONFLICT');
  });

  it('serviceUnavailable carries 503 / SERVICE_UNAVAILABLE', () => {
    expect(serviceUnavailable().statusCode).toBe(503);
    expect(serviceUnavailable().code).toBe('SERVICE_UNAVAILABLE');
  });

  it('5xx errors are not exposed by default', () => {
    const err = new AppError({ message: 'boom', statusCode: 500 });
    expect(err.expose).toBe(false);
    expect(err.code).toBe('INTERNAL_ERROR');
  });
});
