/**
 * Minimal Docker Engine API client over the Docker daemon's unix socket.
 *
 * There is no `docker` CLI binary on this VM (and none in the runtime image),
 * so this client talks to the Engine API directly with Node's built-in
 * `http` module (`socketPath`). No external dependencies.
 *
 * API reference: https://docs.docker.com/engine/api/version-history/
 * (pinned to v1.43, supported by Engine 24+).
 *
 * Honesty rule: a transport failure (socket missing, connection refused)
 * is surfaced as `DockerUnavailableError` (503 / `docker_unavailable`) and
 * must never be turned into a fabricated execution result upstream.
 */
import http from 'node:http';
import { env } from '../config/env';
import { AppError } from '../api/errors';

const API_VERSION = 'v1.43';

/** The Docker daemon cannot be reached at all (socket missing / refused). */
export class DockerUnavailableError extends AppError {
  constructor(message = 'Docker daemon is unavailable', details?: unknown) {
    super({
      message,
      statusCode: 503,
      code: 'docker_unavailable',
      details,
      expose: true,
    });
  }
}

/** The daemon answered, but the request failed (bad image, bad payload, ...). */
export class DockerApiError extends AppError {
  /** The HTTP status the Docker daemon itself returned. */
  public readonly dockerStatus: number;

  constructor(message: string, dockerStatus: number, details?: unknown) {
    super({
      message,
      // A Docker-side failure is a bad-gateway-style dependency failure.
      statusCode: 502,
      code: 'docker_api_error',
      details,
      expose: true,
    });
    this.dockerStatus = dockerStatus;
  }
}

export interface DockerTransportRequest {
  method: string;
  path: string;
  body?: unknown;
  signal?: AbortSignal;
}

export interface DockerTransportResponse {
  status: number;
  body: Buffer;
}

/** Injectable transport so unit tests can fake the daemon without Docker. */
export interface DockerTransport {
  request(req: DockerTransportRequest): Promise<DockerTransportResponse>;
}

function isAbortError(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.name === 'AbortError' || (err as NodeJS.ErrnoException).code === 'ABORT_ERR')
  );
}

function mapSocketError(err: unknown): Error {
  if (isAbortError(err)) return err as Error;
  const code = (err as NodeJS.ErrnoException).code;
  if (code === 'ENOENT' || code === 'ECONNREFUSED' || code === 'EACCES' || code === 'ETIMEDOUT') {
    return new DockerUnavailableError(
      `Docker daemon is unreachable at the configured socket (${code})`,
      { code },
    );
  }
  return err instanceof Error ? err : new Error(String(err));
}

/** Real transport: HTTP over the Docker daemon's unix socket. */
export class UnixSocketTransport implements DockerTransport {
  constructor(private readonly socketPath: string) {}

  request({ method, path, body, signal }: DockerTransportRequest): Promise<DockerTransportResponse> {
    return new Promise<DockerTransportResponse>((resolve, reject) => {
      const payload =
        body === undefined ? undefined : Buffer.from(JSON.stringify(body), 'utf8');
      const req = http.request(
        {
          socketPath: this.socketPath,
          method,
          path,
          signal,
          headers: payload
            ? { 'Content-Type': 'application/json', 'Content-Length': payload.length }
            : {},
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer | string) => {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          });
          res.on('end', () => {
            resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks) });
          });
          res.on('error', (err) => reject(mapSocketError(err)));
        },
      );
      req.on('error', (err) => reject(mapSocketError(err)));
      if (payload) req.write(payload);
      req.end();
    });
  }
}

export interface CreateContainerOptions {
  image: string;
  cmd: string[];
  workingDir?: string;
  env?: string[];
  memoryBytes?: number;
  nanoCpus?: number;
  networkMode?: string;
  readonlyRootfs?: boolean;
}

export interface ContainerWaitResult {
  statusCode: number;
  error?: { message: string } | null;
}

function dockerErrorMessage(status: number, body: Buffer): string {
  try {
    const parsed = JSON.parse(body.toString('utf8')) as { message?: unknown };
    if (typeof parsed.message === 'string' && parsed.message.length > 0) {
      return parsed.message;
    }
  } catch {
    // Not JSON — fall through to the raw body.
  }
  const raw = body.toString('utf8').trim();
  return raw.length > 0 ? raw : `Docker API request failed with HTTP ${status}`;
}

function assertOk(res: DockerTransportResponse, context: string): void {
  if (res.status >= 200 && res.status < 300) return;
  throw new DockerApiError(`${context}: ${dockerErrorMessage(res.status, res.body)}`, res.status);
}

/**
 * Demultiplex a Docker log stream.
 *
 * With TTY disabled (our case) the daemon returns a multiplexed stream:
 * each frame is an 8-byte header (1 byte stream id — 1 = stdout, 2 = stderr —
 * 3 bytes padding, 4-byte big-endian payload length) followed by the payload.
 * A truncated trailing frame is dropped. If the payload does not look
 * multiplexed at all (e.g. a TTY/raw stream), the whole buffer is stdout.
 */
export function demultiplexDockerLogs(raw: Buffer): { stdout: string; stderr: string } {
  const stdoutChunks: Buffer[] = [];
  const stderrChunks: Buffer[] = [];
  if (raw.length === 0) return { stdout: '', stderr: '' };

  const firstStream = raw.readUInt8(0);
  if (firstStream !== 1 && firstStream !== 2) {
    // Not a multiplexed stream — treat everything as stdout.
    return { stdout: raw.toString('utf8'), stderr: '' };
  }

  let offset = 0;
  while (offset + 8 <= raw.length) {
    const stream = raw.readUInt8(offset);
    const size = raw.readUInt32BE(offset + 4);
    offset += 8;
    if (offset + size > raw.length) break; // truncated final frame: drop it
    const payload = raw.subarray(offset, offset + size);
    if (stream === 1) stdoutChunks.push(Buffer.from(payload));
    else if (stream === 2) stderrChunks.push(Buffer.from(payload));
    offset += size;
  }
  return {
    stdout: Buffer.concat(stdoutChunks).toString('utf8'),
    stderr: Buffer.concat(stderrChunks).toString('utf8'),
  };
}

export class DockerClient {
  private readonly transport: DockerTransport;

  constructor(options: { socketPath?: string; transport?: DockerTransport } = {}) {
    this.transport =
      options.transport ??
      new UnixSocketTransport(options.socketPath ?? env.SANDBOX_DOCKER_SOCKET);
  }

  async createContainer(opts: CreateContainerOptions): Promise<string> {
    const res = await this.transport.request({
      method: 'POST',
      path: `/${API_VERSION}/containers/create`,
      body: {
        Image: opts.image,
        Cmd: opts.cmd,
        WorkingDir: opts.workingDir ?? '/workspace',
        Env: opts.env ?? [],
        Tty: false,
        AttachStdout: true,
        AttachStderr: true,
        OpenStdin: false,
        HostConfig: {
          Memory: opts.memoryBytes,
          NanoCpus: opts.nanoCpus,
          NetworkMode: opts.networkMode ?? 'none',
          Privileged: false,
          ReadonlyRootfs: opts.readonlyRootfs ?? true,
          CapDrop: ['ALL'],
          // Writable scratch space only; the root filesystem stays read-only.
          Tmpfs: { '/tmp': 'rw,noexec,nosuid,nodev,size=64m' },
          AutoRemove: false, // we remove explicitly after fetching logs
        },
      },
    });
    assertOk(res, 'Failed to create sandbox container');
    let parsed: { Id?: unknown };
    try {
      parsed = JSON.parse(res.body.toString('utf8')) as { Id?: unknown };
    } catch {
      throw new DockerApiError('Docker returned an unreadable create-container response', res.status);
    }
    if (typeof parsed.Id !== 'string' || parsed.Id.length === 0) {
      throw new DockerApiError('Docker did not return a container id', res.status);
    }
    return parsed.Id;
  }

  async startContainer(containerId: string): Promise<void> {
    const res = await this.transport.request({
      method: 'POST',
      path: `/${API_VERSION}/containers/${encodeURIComponent(containerId)}/start`,
    });
    assertOk(res, 'Failed to start sandbox container');
  }

  /**
   * Block until the container exits. Pass an AbortSignal to abandon the
   * wait (the caller then kills the container); the abort surfaces as an
   * AbortError, never as a fake result.
   */
  async waitContainer(containerId: string, signal?: AbortSignal): Promise<ContainerWaitResult> {
    const res = await this.transport.request({
      method: 'POST',
      path: `/${API_VERSION}/containers/${encodeURIComponent(containerId)}/wait?condition=not-running`,
      signal,
    });
    assertOk(res, 'Failed to wait for sandbox container');
    let parsed: { StatusCode?: unknown; Error?: { message: string } | null };
    try {
      parsed = JSON.parse(res.body.toString('utf8')) as {
        StatusCode?: unknown;
        Error?: { message: string } | null;
      };
    } catch {
      throw new DockerApiError('Docker returned an unreadable wait response', res.status);
    }
    // Docker's JSON uses PascalCase (`StatusCode`); normalize to camelCase.
    if (typeof parsed.StatusCode !== 'number') {
      throw new DockerApiError('Docker wait response has no numeric StatusCode', res.status);
    }
    return { statusCode: parsed.StatusCode, error: parsed.Error ?? null };
  }

  /** Raw (multiplexed) stdout+stderr of a stopped container. */
  async logsContainer(containerId: string): Promise<Buffer> {
    const res = await this.transport.request({
      method: 'GET',
      path: `/${API_VERSION}/containers/${encodeURIComponent(containerId)}/logs?stdout=1&stderr=1`,
    });
    assertOk(res, 'Failed to fetch sandbox container logs');
    return res.body;
  }

  /** SIGKILL the container. A 404 (already exited) is not an error. */
  async killContainer(containerId: string): Promise<void> {
    try {
      const res = await this.transport.request({
        method: 'POST',
        path: `/${API_VERSION}/containers/${encodeURIComponent(containerId)}/kill`,
      });
      assertOk(res, 'Failed to kill sandbox container');
    } catch (err) {
      if (err instanceof DockerApiError && err.dockerStatus === 404) return;
      throw err;
    }
  }

  /** Remove the container (forced). A 404 (already gone) is not an error. */
  async removeContainer(containerId: string): Promise<void> {
    try {
      const res = await this.transport.request({
        method: 'DELETE',
        path: `/${API_VERSION}/containers/${encodeURIComponent(containerId)}?force=1&v=0`,
      });
      assertOk(res, 'Failed to remove sandbox container');
    } catch (err) {
      if (err instanceof DockerApiError && err.dockerStatus === 404) return;
      throw err;
    }
  }
}
