export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly expose: boolean;

  constructor(options: {
    message: string;
    statusCode?: number;
    code?: string;
    details?: unknown;
    expose?: boolean;
  }) {
    super(options.message);
    this.name = 'AppError';
    this.statusCode = options.statusCode ?? 500;
    this.code = options.code ?? 'INTERNAL_ERROR';
    this.details = options.details;
    this.expose = options.expose ?? this.statusCode < 500;
  }
}

export function notFound(message = 'Resource not found', details?: unknown): AppError {
  return new AppError({ message, statusCode: 404, code: 'NOT_FOUND', details });
}

export function badRequest(message = 'Bad request', details?: unknown): AppError {
  return new AppError({ message, statusCode: 400, code: 'BAD_REQUEST', details });
}

export function unauthorized(message = 'Unauthorized', details?: unknown): AppError {
  return new AppError({ message, statusCode: 401, code: 'UNAUTHORIZED', details });
}

export function forbidden(message = 'Forbidden', details?: unknown): AppError {
  return new AppError({ message, statusCode: 403, code: 'FORBIDDEN', details });
}

export function conflict(message = 'Conflict', details?: unknown): AppError {
  return new AppError({ message, statusCode: 409, code: 'CONFLICT', details });
}

export function serviceUnavailable(message = 'Service unavailable', details?: unknown): AppError {
  return new AppError({ message, statusCode: 503, code: 'SERVICE_UNAVAILABLE', details });
}
