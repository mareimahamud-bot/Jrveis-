/**
 * Docker sandbox executor.
 *
 * Runs untrusted code inside a throwaway container driven by the Docker
 * Engine API (see ./docker-client.ts). No `docker` CLI is used and no file
 * copy step is needed: the code is executed inline as exec argv.
 *
 * Safety model:
 * - Container: no network (NetworkMode from SANDBOX_NETWORK, default
 *   `none`), no privileges, all Linux capabilities dropped, read-only root
 *   filesystem (writable /tmp only), memory + CPU limits.
 * - Code is passed as an argv element (`node -e`, `python3 -c`), never
 *   interpolated into a shell string — EXCEPT the `shell` language, where
 *   the submitted code IS the shell command by design (`sh -c <code>`) and
 *   must be treated as fully trusted shell input by the caller.
 * - Timeout is enforced by killing the container; the result reports
 *   `timedOut: true` with the real post-kill exit code.
 * - The container is always removed afterwards (best-effort, in `finally`).
 *
 * Honesty rule: if the Docker daemon is unreachable the executor throws
 * `DockerUnavailableError` (503 / `docker_unavailable`). It never returns a
 * fabricated stdout / exit code.
 */
import { env } from '../config/env';
import { AppError, badRequest } from '../api/errors';
import {
  DockerClient,
  demultiplexDockerLogs,
} from './docker-client';

export type SandboxLanguage = 'node' | 'python' | 'shell';

export const SANDBOX_LANGUAGES: readonly SandboxLanguage[] = ['node', 'python', 'shell'];

/** Maximum submitted code size (bytes, UTF-8). */
export const MAX_CODE_BYTES = 64 * 1024;
/** Maximum captured output per stream (stdout / stderr). */
export const MAX_OUTPUT_BYTES = 256 * 1024;

/**
 * Per-language images. SANDBOX_IMAGE overrides the `node` image only (its
 * default is `node:20-alpine`); the python/shell images are fixed so a
 * node-image override cannot silently change what those languages run.
 */
export const LANGUAGE_IMAGES: Record<SandboxLanguage, string> = {
  node: 'node:20-alpine',
  python: 'python:3.12-alpine',
  shell: 'alpine:3.19',
};

export interface SandboxConfig {
  enabled: boolean;
  image: string;
  timeoutMs: number;
  memoryMb: number;
  cpus: number;
  network: string;
  dockerSocket: string;
}

export function defaultSandboxConfig(): SandboxConfig {
  return {
    enabled: env.SANDBOX_ENABLED,
    image: env.SANDBOX_IMAGE,
    timeoutMs: env.SANDBOX_TIMEOUT_MS,
    memoryMb: env.SANDBOX_MEMORY_MB,
    cpus: env.SANDBOX_CPUS,
    network: env.SANDBOX_NETWORK,
    dockerSocket: env.SANDBOX_DOCKER_SOCKET,
  };
}

export function imageForLanguage(language: SandboxLanguage, config: SandboxConfig): string {
  return language === 'node' ? config.image : LANGUAGE_IMAGES[language];
}

/**
 * Build the container's argv. Code is an argv element, not a shell string,
 * so shell metacharacters in node/python code cannot escape the interpreter.
 * For `shell`, the code IS the command (`sh -c`) — see the module docblock.
 */
export function buildSandboxCommand(language: SandboxLanguage, code: string): string[] {
  switch (language) {
    case 'node':
      return ['node', '-e', code];
    case 'python':
      return ['python3', '-c', code];
    case 'shell':
      return ['sh', '-c', code];
    default:
      throw badRequest(`Unsupported sandbox language: ${String(language)}`);
  }
}

export interface SandboxExecuteInput {
  language: SandboxLanguage;
  code: string;
  timeoutMs?: number;
  memoryMb?: number;
}

export interface SandboxExecuteResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
  language: SandboxLanguage;
  /** True when stdout or stderr was cut at MAX_OUTPUT_BYTES. */
  truncated: boolean;
}

function isAbortError(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.name === 'AbortError' || (err as NodeJS.ErrnoException).code === 'ABORT_ERR')
  );
}

function capStream(text: string): { text: string; truncated: boolean } {
  if (Buffer.byteLength(text, 'utf8') <= MAX_OUTPUT_BYTES) {
    return { text, truncated: false };
  }
  // Cut on a byte boundary without splitting a UTF-8 sequence.
  const buf = Buffer.from(text, 'utf8').subarray(0, MAX_OUTPUT_BYTES);
  return { text: buf.toString('utf8'), truncated: true };
}

export class SandboxExecutor {
  private readonly client: DockerClient;
  private readonly config: SandboxConfig;

  constructor(options: { client?: DockerClient; config?: SandboxConfig } = {}) {
    this.config = options.config ?? defaultSandboxConfig();
    this.client =
      options.client ?? new DockerClient({ socketPath: this.config.dockerSocket });
  }

  async execute(input: SandboxExecuteInput): Promise<SandboxExecuteResult> {
    const startedAt = Date.now();

    if (!this.config.enabled) {
      throw new AppError({
        message: 'Sandbox execution is disabled (SANDBOX_ENABLED=false)',
        statusCode: 403,
        code: 'SANDBOX_DISABLED',
        expose: true,
      });
    }
    if (!SANDBOX_LANGUAGES.includes(input.language)) {
      throw badRequest(`Unsupported sandbox language: ${String(input.language)}`);
    }
    const code = input.code ?? '';
    if (code.trim().length === 0) {
      throw badRequest('Sandbox code must not be empty');
    }
    if (Buffer.byteLength(code, 'utf8') > MAX_CODE_BYTES) {
      throw badRequest(
        `Sandbox code exceeds the ${MAX_CODE_BYTES / 1024} KB limit`,
      );
    }

    // Per-request timeout may not exceed the configured ceiling.
    const timeoutMs = Math.min(
      Math.max(input.timeoutMs ?? this.config.timeoutMs, 100),
      this.config.timeoutMs,
    );
    const memoryMb = Math.max(16, input.memoryMb ?? this.config.memoryMb);
    const image = imageForLanguage(input.language, this.config);
    const cmd = buildSandboxCommand(input.language, code);

    let containerId: string | undefined;
    let timedOut = false;
    let exitCode: number | null = null;

    try {
      containerId = await this.client.createContainer({
        image,
        cmd,
        workingDir: '/workspace',
        memoryBytes: memoryMb * 1024 * 1024,
        nanoCpus: Math.round(this.config.cpus * 1_000_000_000),
        networkMode: this.config.network,
        readonlyRootfs: true,
      });
      await this.client.startContainer(containerId);

      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), timeoutMs);
      try {
        const wait = await this.client.waitContainer(containerId, abort.signal);
        exitCode = wait.statusCode;
      } catch (err) {
        if (!isAbortError(err)) throw err;
        // Timeout: kill the container and wait for the kill to land so the
        // exit code and logs are final. Never fabricate a result.
        timedOut = true;
        await this.client.killContainer(containerId);
        const wait = await this.client.waitContainer(containerId);
        exitCode = wait.statusCode;
      } finally {
        clearTimeout(timer);
      }

      const rawLogs = await this.client.logsContainer(containerId);
      const { stdout, stderr } = demultiplexDockerLogs(rawLogs);
      const cappedStdout = capStream(stdout);
      const cappedStderr = capStream(stderr);

      return {
        stdout: cappedStdout.text,
        stderr: cappedStderr.text,
        exitCode,
        timedOut,
        durationMs: Date.now() - startedAt,
        language: input.language,
        truncated: cappedStdout.truncated || cappedStderr.truncated,
      };
    } finally {
      // Always clean up, even on timeout / Docker errors. Best-effort: a
      // failed removal must not mask the execution result or error.
      if (containerId) {
        await this.client.removeContainer(containerId).catch(() => undefined);
      }
    }
  }
}

/** Shared executor used by the API route (default env-based config). */
export const sandboxExecutor = new SandboxExecutor();
