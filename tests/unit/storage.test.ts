import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import type { S3Client } from '@aws-sdk/client-s3';
import {
  LocalStorageService,
  createStorageService,
  storageService,
} from '../../src/files/storage.service';
import {
  S3StorageService,
  resolveS3Config,
  type S3StorageConfig,
} from '../../src/files/s3-adapter';

const tmpRoot = path.resolve(process.cwd(), 'tmp-test-storage');

const validS3Config: S3StorageConfig = {
  endpoint: 'http://localhost:9000',
  region: 'us-east-1',
  bucket: 'test-bucket',
  accessKeyId: 'test-key',
  secretAccessKey: 'test-secret',
  forcePathStyle: true,
};

/** Minimal S3 client double: dispatches on the command class name. */
function mockClient(
  handlers: Record<string, (cmd: any) => unknown>,
): S3Client {
  return {
    send: async (cmd: any) => {
      const name = cmd.constructor.name as string;
      const handler = handlers[name];
      if (!handler) throw new Error(`unexpected S3 command: ${name}`);
      return handler(cmd);
    },
  } as unknown as S3Client;
}

describe('LocalStorageService', () => {
  beforeAll(async () => {
    await fs.mkdir(tmpRoot, { recursive: true });
  });
  afterAll(async () => {
    await fs.rm(tmpRoot, { recursive: true, force: true });
  });

  it('saves and reads text files', async () => {
    const svc = new LocalStorageService(tmpRoot);
    const saved = await svc.saveText('user1/project1/hello.txt', 'hello jarvis');
    expect(saved.sizeBytes).toBeGreaterThan(0);
    expect(saved.sha256).toHaveLength(64);
    const content = await svc.readText('user1/project1/hello.txt');
    expect(content).toBe('hello jarvis');
  });

  it('blocks path traversal', async () => {
    const svc = new LocalStorageService(tmpRoot);
    await expect(svc.saveText('../escape.txt', 'nope')).rejects.toThrow(/Invalid storage key/);
    await expect(svc.readText('../../etc/passwd')).rejects.toThrow(/Invalid storage key/);
  });
});

describe('createStorageService', () => {
  it('returns the local implementation when STORAGE_DRIVER is local', () => {
    expect(createStorageService()).toBeInstanceOf(LocalStorageService);
    expect(storageService).toBeInstanceOf(LocalStorageService);
  });
});

describe('S3 config validation', () => {
  it('throws naming every missing variable', () => {
    expect(
      () =>
        resolveS3Config({
          endpoint: '',
          bucket: '',
          accessKeyId: '',
          secretAccessKey: '',
        }),
    ).toThrow(
      /S3_ENDPOINT.*S3_BUCKET.*S3_ACCESS_KEY_ID.*S3_SECRET_ACCESS_KEY/s,
    );
  });

  it('throws when only the endpoint is missing', () => {
    expect(() => resolveS3Config({ ...validS3Config, endpoint: '' })).toThrow(
      /S3_ENDPOINT/,
    );
  });

  it('accepts a complete config', () => {
    expect(resolveS3Config(validS3Config)).toEqual(validS3Config);
  });

  it('the constructor throws on missing config', () => {
    expect(
      () =>
        new S3StorageService({
          endpoint: '',
          bucket: '',
          accessKeyId: '',
          secretAccessKey: '',
        }),
    ).toThrow(/S3_ENDPOINT/);
  });
});

describe('S3StorageService (mocked client)', () => {
  it('saves text and reports the real hash, size and s3:// path', async () => {
    let captured: any;
    const client = mockClient({
      PutObjectCommand: (cmd: any) => {
        captured = cmd.input;
        return {};
      },
    });
    const svc = new S3StorageService(validS3Config, client);
    const saved = await svc.saveText('user1/project1/hello.txt', 'hello s3');

    expect(captured.Bucket).toBe('test-bucket');
    expect(captured.Key).toBe('user1/project1/hello.txt');
    expect(captured.Body.toString('utf-8')).toBe('hello s3');
    expect(saved.storageKey).toBe('user1/project1/hello.txt');
    expect(saved.sizeBytes).toBe(Buffer.byteLength('hello s3', 'utf-8'));
    expect(saved.sha256).toBe(
      crypto.createHash('sha256').update('hello s3', 'utf-8').digest('hex'),
    );
    expect(saved.absolutePath).toBe('s3://test-bucket/user1/project1/hello.txt');
  });

  it('reads text from the downloaded bytes', async () => {
    const client = mockClient({
      GetObjectCommand: (cmd: any) => {
        expect(cmd.input.Bucket).toBe('test-bucket');
        expect(cmd.input.Key).toBe('user1/readme.txt');
        return {
          Body: { transformToString: async () => 'downloaded content' },
        };
      },
    });
    const svc = new S3StorageService(validS3Config, client);
    await expect(svc.readText('user1/readme.txt')).resolves.toBe(
      'downloaded content',
    );
  });

  it('reads text from a plain stream body without the SDK mixin', async () => {
    const { Readable } = await import('stream');
    const client = mockClient({
      GetObjectCommand: () => ({
        Body: Readable.from([Buffer.from('chunk-one '), Buffer.from('chunk-two')]),
      }),
    });
    const svc = new S3StorageService(validS3Config, client);
    await expect(svc.readText('user1/stream.txt')).resolves.toBe(
      'chunk-one chunk-two',
    );
  });

  it('exists() returns true on HeadObject success and false on NotFound', async () => {
    const client = mockClient({
      HeadObjectCommand: (cmd: any) => {
        if (cmd.input.Key === 'missing.txt') {
          const err = new Error('Not Found') as Error & { name: string };
          err.name = 'NotFound';
          throw err;
        }
        return {};
      },
    });
    const svc = new S3StorageService(validS3Config, client);
    await expect(svc.exists('present.txt')).resolves.toBe(true);
    await expect(svc.exists('missing.txt')).resolves.toBe(false);
  });

  it('exists() rethrows non-NotFound errors', async () => {
    const client = mockClient({
      HeadObjectCommand: () => {
        throw new Error('AccessDenied');
      },
    });
    const svc = new S3StorageService(validS3Config, client);
    await expect(svc.exists('x.txt')).rejects.toThrow('AccessDenied');
  });

  it('rejects keys with .. segments or a leading slash', async () => {
    const client = mockClient({});
    const svc = new S3StorageService(validS3Config, client);
    await expect(svc.saveText('../escape.txt', 'nope')).rejects.toThrow(
      /Invalid storage key/,
    );
    await expect(svc.readText('a/../../etc/passwd')).rejects.toThrow(
      /Invalid storage key/,
    );
    await expect(svc.exists('/absolute.txt')).rejects.toThrow(
      /Invalid storage key/,
    );
  });
});
