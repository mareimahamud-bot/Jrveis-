import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import crypto from 'crypto';
import { env } from '../config/env';
import type { SavedFile, StorageService } from './storage.service';

export interface S3StorageConfig {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
}

/**
 * Resolve the S3 config from env, applying any explicit overrides.
 * Throws a clear error naming every missing variable instead of letting
 * the S3 client fail later with an opaque signing/endpoint error.
 */
export function resolveS3Config(
  overrides: Partial<S3StorageConfig> = {},
): S3StorageConfig {
  const cfg: S3StorageConfig = {
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    bucket: env.S3_BUCKET,
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
    ...overrides,
  };
  const missing: string[] = [];
  if (!cfg.endpoint) missing.push('S3_ENDPOINT');
  if (!cfg.bucket) missing.push('S3_BUCKET');
  if (!cfg.accessKeyId) missing.push('S3_ACCESS_KEY_ID');
  if (!cfg.secretAccessKey) missing.push('S3_SECRET_ACCESS_KEY');
  if (missing.length > 0) {
    throw new Error(
      `S3 storage is misconfigured: missing ${missing.join(', ')}. ` +
        `Set them when STORAGE_DRIVER=s3 (S3_ENDPOINT is the S3-compatible ` +
        `endpoint, e.g. your MinIO URL or https://s3.<region>.amazonaws.com).`,
    );
  }
  return cfg;
}

/**
 * S3-compatible object storage (AWS S3, MinIO, or any S3-compatible
 * endpoint). Implements the same StorageService interface as the local
 * adapter, so callers do not care which driver is active.
 *
 * The optional `client` parameter exists so tests can inject a mock
 * client; production code omits it and a real S3Client is built from the
 * resolved config.
 */
export class S3StorageService implements StorageService {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(config: Partial<S3StorageConfig> = {}, client?: S3Client) {
    const cfg = resolveS3Config(config);
    this.bucket = cfg.bucket;
    this.client =
      client ??
      new S3Client({
        endpoint: cfg.endpoint,
        region: cfg.region,
        forcePathStyle: cfg.forcePathStyle,
        credentials: {
          accessKeyId: cfg.accessKeyId,
          secretAccessKey: cfg.secretAccessKey,
        },
      });
  }

  async saveText(storageKey: string, content: string): Promise<SavedFile> {
    const key = validateKey(storageKey);
    const buf = Buffer.from(content, 'utf-8');
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buf,
        ContentType: 'text/plain; charset=utf-8',
      }),
    );
    return {
      storageKey: key,
      sizeBytes: buf.byteLength,
      // Hash of the actual bytes uploaded, not of a re-encoded string.
      sha256: crypto.createHash('sha256').update(buf).digest('hex'),
      absolutePath: `s3://${this.bucket}/${key}`,
    };
  }

  async readText(storageKey: string): Promise<string> {
    const key = validateKey(storageKey);
    const res = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    if (!res.Body) {
      throw new Error(`S3 object ${this.bucket}/${key} returned an empty body`);
    }
    const buf = await bodyToBuffer(res.Body);
    return buf.toString('utf-8');
  }

  async exists(storageKey: string): Promise<boolean> {
    const key = validateKey(storageKey);
    try {
      await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return true;
    } catch (err) {
      if (isNotFound(err)) return false;
      throw err;
    }
  }
}

/**
 * Reject keys that escape the bucket namespace: '..' segments or a
 * leading '/'. The local adapter resolves keys under a root directory;
 * S3 has no directories, so the same rule is enforced on the key itself.
 */
export function validateKey(storageKey: string): string {
  if (!storageKey || storageKey.startsWith('/')) {
    throw new Error('Invalid storage key');
  }
  const segments = storageKey.split('/');
  if (segments.some((s) => s === '..')) {
    throw new Error('Invalid storage key');
  }
  return storageKey;
}

function isNotFound(err: unknown): boolean {
  if (err && typeof err === 'object') {
    const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
    return e.name === 'NotFound' || e.$metadata?.httpStatusCode === 404;
  }
  return false;
}

/**
 * Collect a GetObject body into a Buffer. Prefers the SDK stream mixin's
 * transformToString, falls back to plain string/bytes or a manual async
 * stream read so non-SDK bodies (e.g. test doubles) work too.
 */
async function bodyToBuffer(body: unknown): Promise<Buffer> {
  const b = body as {
    transformToString?: (encoding?: string) => Promise<string>;
  };
  if (typeof b.transformToString === 'function') {
    return Buffer.from(await b.transformToString('utf-8'), 'utf-8');
  }
  if (typeof body === 'string') return Buffer.from(body, 'utf-8');
  if (Buffer.isBuffer(body)) return body;
  if (body instanceof Uint8Array) return Buffer.from(body);
  const chunks: Buffer[] = [];
  for await (const chunk of body as AsyncIterable<Uint8Array>) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}
