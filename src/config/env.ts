import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  APP_NAME: z.string().default('JARVIS AI OS'),
  API_BASE_URL: z.string().url().default('http://localhost:3000'),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),

  JWT_ACCESS_SECRET: z.string().min(16).default('CHANGE_ME_ACCESS_SECRET_MIN_32_CHARS'),
  JWT_REFRESH_SECRET: z.string().min(16).default('CHANGE_ME_REFRESH_SECRET_MIN_32_CHARS'),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_TTL_SECONDS: z.coerce.number().int().positive().default(2592000),
  BCRYPT_ROUNDS: z.coerce.number().int().min(8).max(15).default(12),

  DATABASE_URL: z.string().default('postgresql://jarvis:jarvis@localhost:5432/jarvis?schema=public'),
  REDIS_URL: z.string().default('redis://localhost:6379'),

  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  STORAGE_LOCAL_ROOT: z.string().default('./storage'),

  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(5),
  TASK_DEFAULT_TIMEOUT_MS: z.coerce.number().int().positive().default(300000),
  MAX_PARALLEL_TASKS_PER_PROJECT: z.coerce.number().int().positive().default(10),

  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_BASE_URL: z.string().default('https://api.openai.com/v1'),
  ANTHROPIC_API_KEY: z.string().optional().default(''),
  ANTHROPIC_BASE_URL: z.string().default('https://api.anthropic.com'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_BASE_URL: z.string().default('https://generativelanguage.googleapis.com'),
  OLLAMA_BASE_URL: z.string().default('http://localhost:11434'),
  DEFAULT_LLM_PROVIDER: z.string().default('ollama'),
  DEFAULT_LLM_MODEL: z.string().default('llama3.1'),

  STT_PROVIDER: z.string().default('none'),
  TTS_PROVIDER: z.string().default('none'),
  IMAGE_PROVIDER: z.string().default('none'),
  VIDEO_PROVIDER: z.string().default('none'),
  AUDIO_PROVIDER: z.string().default('none'),
  THREED_PROVIDER: z.string().default('none'),

  PYTHON_AI_URL: z.string().default('http://localhost:8001'),
  PYTHON_RESEARCH_URL: z.string().default('http://localhost:8002'),
  PYTHON_DATA_URL: z.string().default('http://localhost:8003'),
  PYTHON_MEDIA_URL: z.string().default('http://localhost:8004'),

  DEVICE_GATEWAY_ENABLED: z
    .string()
    .default('true')
    .transform((v) => v === 'true'),
  DEVICE_REQUIRE_REGISTRATION: z
    .string()
    .default('true')
    .transform((v) => v === 'true'),

  BOOTSTRAP_ADMIN_EMAIL: z.string().email().default('admin@jarvis.local'),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().default('ChangeMeNow!123'),
  BOOTSTRAP_ADMIN_NAME: z.string().default('JARVIS Admin'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration');
}

export const env = parsed.data;

export const corsOrigins = env.CORS_ORIGINS.split(',')
  .map((s) => s.trim())
  .filter(Boolean);

export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
