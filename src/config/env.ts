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

  // S3-compatible object storage (used when STORAGE_DRIVER=s3).
  S3_ENDPOINT: z.string().default(''),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().default(''),
  S3_ACCESS_KEY_ID: z.string().optional().default(''),
  S3_SECRET_ACCESS_KEY: z.string().optional().default(''),
  S3_FORCE_PATH_STYLE: z
    .string()
    .default('true')
    .transform((v) => v === 'true'),

  // Docker sandbox executor (used by the worker/API to run untrusted code).
  SANDBOX_ENABLED: z
    .string()
    .default('true')
    .transform((v) => v === 'true'),
  SANDBOX_IMAGE: z.string().default('node:20-alpine'),
  SANDBOX_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
  SANDBOX_MEMORY_MB: z.coerce.number().int().positive().default(512),
  SANDBOX_CPUS: z.coerce.number().positive().default(1),
  SANDBOX_NETWORK: z.string().default('none'),
  SANDBOX_DOCKER_SOCKET: z.string().default('/var/run/docker.sock'),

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

  // Voice / media provider API keys (only the configured provider's key is needed).
  ELEVENLABS_API_KEY: z.string().optional().default(''),
  STABILITY_API_KEY: z.string().optional().default(''),
  RUNWAY_API_KEY: z.string().optional().default(''),

  // Research provider API keys (Semantic Scholar and PubMed work without a key, at lower rate limits).
  SERPAPI_API_KEY: z.string().optional().default(''),
  SEMANTIC_SCHOLAR_API_KEY: z.string().optional().default(''),
  NCBI_API_KEY: z.string().optional().default(''),

  // OAuth client credentials for integrations (Google / Slack / GitHub).
  // Tokens are stored encrypted; set OAUTH_TOKEN_ENCRYPTION_KEY to a random
  // 32-byte hex value (openssl rand -hex 32) before enabling OAuth.
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  GOOGLE_REDIRECT_URI: z.string().default('http://localhost:3000/api/v1/oauth/google/callback'),
  SLACK_CLIENT_ID: z.string().optional().default(''),
  SLACK_CLIENT_SECRET: z.string().optional().default(''),
  SLACK_REDIRECT_URI: z.string().default('http://localhost:3000/api/v1/oauth/slack/callback'),
  GITHUB_CLIENT_ID: z.string().optional().default(''),
  GITHUB_CLIENT_SECRET: z.string().optional().default(''),
  GITHUB_REDIRECT_URI: z.string().default('http://localhost:3000/api/v1/oauth/github/callback'),
  OAUTH_TOKEN_ENCRYPTION_KEY: z.string().optional().default(''),

  GERVIZ_ENGINE_URL: z.string().default('http://localhost:8000'),

  // Ten-project company integrations (docs/INTEGRATIONS_10.md).
  // All optional: an integration stays disabled until its vars are set.
  AGENT_REACH_BIN: z.string().optional().default(''),
  N8N_WEBHOOK_BASE_URL: z.string().optional().default(''),
  N8N_API_KEY: z.string().optional().default(''),
  OPENCLAW_GATEWAY_URL: z.string().optional().default(''),
  OPENCLAW_GATEWAY_TOKEN: z.string().optional().default(''),
  MEMPALACE_URL: z.string().optional().default(''),
  MEMPALACE_API_KEY: z.string().optional().default(''),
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
