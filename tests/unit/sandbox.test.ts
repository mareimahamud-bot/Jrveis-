import { describe, it, expect } from 'vitest';
import {
  DockerClient,
  DockerUnavailableError,
  demultiplexDockerLogs,
  type DockerTransport,
  type DockerTransportRequest,
  type DockerTransportResponse,
} from '../../src/sandbox/docker-client';
import {
  SandboxExecutor,
  buildSandboxCommand,
  imageForLanguage,
  defaultSandboxConfig,
  MAX_CODE_BYTES,
  MAX_OUTPUT_BYTES,
  type SandboxConfig,
} from '../../src/sandbox/executor';

function frame(stream: 1 | 2, text: string): Buffer {
  const payload = Buffer.from(text, 'utf8');
  const header = Buffer.alloc(8);
  header.writeUInt8(stream, 0);
  header.writeUInt32BE(payload.length, 4);
  return Buffer.concat([header, payload]);
}

function abortError(): Error {
  const err = new Error('The operation was aborted');
  err.name = 'AbortError';
  return err;
}

function testConfig(overrides: Partial<SandboxConfig> = {}): SandboxConfig {
  return { ...defaultSandboxConfig(), ...overrides };
}

/**
 * Fake Docker daemon. Scripted behaviour:
 * - create -> 201 with a fixed id; start -> 204; kill/remove -> 204.
 * - The FIRST wait call honours `waitDelayMs` (abortable via the signal);
 *   later waits return `laterWaitStatus` immediately (post-kill wait).
 * - logs -> the configured multiplexed `logs` buffer.
 */
class FakeTransport implements DockerTransport {
  calls: Array<{ method: string; path: string; body?: unknown }> = [];
  killed = false;
  removed = false;
  private waitCalls = 0;

  constructor(
    private readonly opts: {
      waitDelayMs?: number;
      waitStatus?: number;
      laterWaitStatus?: number;
      logs?: Buffer;
      failCreateWith?: Error;
    } = {},
  ) {}

  async request(req: DockerTransportRequest): Promise<DockerTransportResponse> {
    this.calls.push({ method: req.method, path: req.path, body: req.body });
    const path = req.path;

    if (this.opts.failCreateWith && path.includes('/containers/create')) {
      throw this.opts.failCreateWith;
    }
    if (path.includes('/containers/create')) {
      return { status: 201, body: Buffer.from(JSON.stringify({ Id: 'fake-container-id' })) };
    }
    if (path.includes('/start')) {
      return { status: 204, body: Buffer.alloc(0) };
    }
    if (path.includes('/wait')) {
      this.waitCalls += 1;
      if (this.waitCalls > 1) {
        return {
          status: 200,
          body: Buffer.from(JSON.stringify({ StatusCode: this.opts.laterWaitStatus ?? 137 })),
        };
      }
      const delay = this.opts.waitDelayMs ?? 0;
      if (req.signal?.aborted) throw abortError();
      if (delay > 0) {
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(resolve, delay);
          req.signal?.addEventListener(
            'abort',
            () => {
              clearTimeout(timer);
              reject(abortError());
            },
            { once: true },
          );
        });
      }
      return {
        status: 200,
        body: Buffer.from(JSON.stringify({ StatusCode: this.opts.waitStatus ?? 0 })),
      };
    }
    if (path.includes('/logs')) {
      return { status: 200, body: this.opts.logs ?? Buffer.alloc(0) };
    }
    if (path.includes('/kill')) {
      this.killed = true;
      return { status: 204, body: Buffer.alloc(0) };
    }
    if (req.method === 'DELETE') {
      this.removed = true;
      return { status: 204, body: Buffer.alloc(0) };
    }
    throw new Error(`Unexpected fake-transport request: ${req.method} ${path}`);
  }
}

describe('demultiplexDockerLogs', () => {
  it('splits stdout and stderr frames', () => {
    const raw = Buffer.concat([frame(1, 'hello '), frame(2, 'oops'), frame(1, 'world')]);
    expect(demultiplexDockerLogs(raw)).toEqual({ stdout: 'hello world', stderr: 'oops' });
  });

  it('returns empty strings for an empty stream', () => {
    expect(demultiplexDockerLogs(Buffer.alloc(0))).toEqual({ stdout: '', stderr: '' });
  });

  it('treats a non-multiplexed (raw/TTY) stream as stdout', () => {
    expect(demultiplexDockerLogs(Buffer.from('plain text'))).toEqual({
      stdout: 'plain text',
      stderr: '',
    });
  });

  it('drops a truncated trailing frame instead of throwing', () => {
    const header = Buffer.alloc(8);
    header.writeUInt8(1, 0);
    header.writeUInt32BE(10, 4); // claims 10 bytes, only 3 follow
    const raw = Buffer.concat([frame(1, 'ok'), header, Buffer.from('abc')]);
    expect(demultiplexDockerLogs(raw)).toEqual({ stdout: 'ok', stderr: '' });
  });
});

describe('buildSandboxCommand / imageForLanguage', () => {
  it('passes node/python code as argv, never through a shell', () => {
    expect(buildSandboxCommand('node', 'console.log("x");')).toEqual([
      'node',
      '-e',
      'console.log("x");',
    ]);
    expect(buildSandboxCommand('python', 'print("x")')).toEqual(['python3', '-c', 'print("x")']);
  });

  it('runs shell code via sh -c (code IS the shell command there)', () => {
    expect(buildSandboxCommand('shell', 'echo hi && ls')).toEqual(['sh', '-c', 'echo hi && ls']);
  });

  it('maps languages to images, with SANDBOX_IMAGE overriding node only', () => {
    const config = testConfig({ image: 'custom-node:1' });
    expect(imageForLanguage('node', config)).toBe('custom-node:1');
    expect(imageForLanguage('python', config)).toBe('python:3.12-alpine');
    expect(imageForLanguage('shell', config)).toBe('alpine:3.19');
  });
});

describe('SandboxExecutor validation', () => {
  const fake = () => new FakeTransport();

  it('rejects empty code with 400', async () => {
    const executor = new SandboxExecutor({ client: new DockerClient({ transport: fake() }), config: testConfig() });
    await expect(executor.execute({ language: 'node', code: '   ' })).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it('rejects code over the 64 KB limit with 400', async () => {
    const executor = new SandboxExecutor({ client: new DockerClient({ transport: fake() }), config: testConfig() });
    await expect(
      executor.execute({ language: 'node', code: 'x'.repeat(MAX_CODE_BYTES + 1) }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('rejects an unknown language with 400', async () => {
    const executor = new SandboxExecutor({ client: new DockerClient({ transport: fake() }), config: testConfig() });
    await expect(
      executor.execute({ language: 'ruby' as never, code: 'puts 1' }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('refuses with SANDBOX_DISABLED (403) when the sandbox is disabled', async () => {
    const executor = new SandboxExecutor({
      client: new DockerClient({ transport: fake() }),
      config: testConfig({ enabled: false }),
    });
    await expect(executor.execute({ language: 'node', code: '1' })).rejects.toMatchObject({
      statusCode: 403,
      code: 'SANDBOX_DISABLED',
    });
  });
});

describe('SandboxExecutor with a fake Docker daemon', () => {
  it('creates a locked-down container, runs it, and removes it', async () => {
    const transport = new FakeTransport({
      logs: Buffer.concat([frame(1, 'hello\n'), frame(2, 'warn\n')]),
    });
    const executor = new SandboxExecutor({
      client: new DockerClient({ transport }),
      config: testConfig(),
    });

    const result = await executor.execute({ language: 'node', code: 'console.log("hello")' });

    expect(result.stdout).toBe('hello\n');
    expect(result.stderr).toBe('warn\n');
    expect(result.exitCode).toBe(0);
    expect(result.timedOut).toBe(false);
    expect(result.language).toBe('node');
    expect(result.truncated).toBe(false);
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
    expect(transport.removed).toBe(true);

    const create = transport.calls.find((c) => c.path.includes('/containers/create'));
    expect(create).toBeDefined();
    const body = create!.body as Record<string, any>;
    expect(body.Image).toBe('node:20-alpine');
    expect(body.Cmd).toEqual(['node', '-e', 'console.log("hello")']);
    expect(body.WorkingDir).toBe('/workspace');
    expect(body.HostConfig.Memory).toBe(512 * 1024 * 1024);
    expect(body.HostConfig.NanoCpus).toBe(1_000_000_000);
    expect(body.HostConfig.NetworkMode).toBe('none');
    expect(body.HostConfig.Privileged).toBe(false);
    expect(body.HostConfig.ReadonlyRootfs).toBe(true);
    expect(body.HostConfig.CapDrop).toEqual(['ALL']);
  });

  it('kills the container and reports timedOut on timeout', async () => {
    const transport = new FakeTransport({ waitDelayMs: 5000, laterWaitStatus: 137 });
    const executor = new SandboxExecutor({
      client: new DockerClient({ transport }),
      config: testConfig(),
    });

    const result = await executor.execute({
      language: 'node',
      code: 'while (true) {}',
      timeoutMs: 100,
    });

    expect(result.timedOut).toBe(true);
    expect(result.exitCode).toBe(137);
    expect(transport.killed).toBe(true);
    expect(transport.removed).toBe(true);
  });

  it('caps output at 256 KB per stream and flags truncation', async () => {
    const big = 'a'.repeat(MAX_OUTPUT_BYTES + 1024);
    const transport = new FakeTransport({ logs: frame(1, big) });
    const executor = new SandboxExecutor({
      client: new DockerClient({ transport }),
      config: testConfig(),
    });

    const result = await executor.execute({ language: 'node', code: 'console.log("x")' });

    expect(result.truncated).toBe(true);
    expect(Buffer.byteLength(result.stdout, 'utf8')).toBeLessThanOrEqual(MAX_OUTPUT_BYTES);
    expect(transport.removed).toBe(true);
  });

  it('still removes the container when log fetching fails', async () => {
    const transport = new FakeTransport();
    // Break the logs call only.
    const origRequest = transport.request.bind(transport);
    transport.request = async (req) => {
      if (req.path.includes('/logs')) return { status: 500, body: Buffer.from('boom') };
      return origRequest(req);
    };
    const executor = new SandboxExecutor({
      client: new DockerClient({ transport }),
      config: testConfig(),
    });

    await expect(executor.execute({ language: 'node', code: '1' })).rejects.toThrow();
    expect(transport.removed).toBe(true);
  });
});

describe('Docker unavailability is never faked', () => {
  it('returns docker_unavailable (503) when the daemon rejects the request', async () => {
    const transport = new FakeTransport({
      failCreateWith: new DockerUnavailableError('Docker daemon is unavailable'),
    });
    const executor = new SandboxExecutor({
      client: new DockerClient({ transport }),
      config: testConfig(),
    });

    await expect(executor.execute({ language: 'node', code: '1' })).rejects.toMatchObject({
      statusCode: 503,
      code: 'docker_unavailable',
    });
    expect(transport.removed).toBe(false); // nothing was created to remove
  });

  it('returns docker_unavailable (503) when the socket itself is unreachable', async () => {
    // Real unix-socket transport pointed at a socket that does not exist.
    // No Docker daemon is involved — the failure must surface, not be faked.
    const client = new DockerClient({ socketPath: '/tmp/jarvis-test-no-such-docker.sock' });
    const executor = new SandboxExecutor({ client, config: testConfig() });

    await expect(executor.execute({ language: 'node', code: '1' })).rejects.toMatchObject({
      statusCode: 503,
      code: 'docker_unavailable',
    });
  });
});
