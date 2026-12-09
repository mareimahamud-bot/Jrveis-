import pino from 'pino';
import { env } from '../config/env';

export const logger = pino({
  name: 'jarvis',
  level: env.LOG_LEVEL,
  transport:
    env.NODE_ENV === 'development'
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        }
      : undefined,
  redact: {
    paths: [
      'req.headers.authorization',
      'headers.authorization',
      'password',
      'token',
      'refreshToken',
      'accessToken',
      'secret',
      'apiKey',
      'credentials',
      '*.password',
      '*.token',
      '*.refreshToken',
      '*.accessToken',
      '*.secret',
      '*.apiKey',
    ],
    remove: true,
  },
});
