import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { env } from '../config/env';
import { S3StorageService } from './s3-adapter';

export interface SavedFile {
  storageKey: string;
  sizeBytes: number;
  sha256: string;
  absolutePath: string;
}

export interface StorageService {
  saveText(storageKey: string, content: string): Promise<SavedFile>;
  readText(storageKey: string): Promise<string>;
  exists(storageKey: string): Promise<boolean>;
}

export class LocalStorageService implements StorageService {
  private root: string;

  constructor(root = env.STORAGE_LOCAL_ROOT) {
    this.root = path.resolve(process.cwd(), root);
  }

  async saveText(storageKey: string, content: string): Promise<SavedFile> {
    const absolutePath = this.resolve(storageKey);
    await fs.mkdir(path.dirname(absolutePath), { recursive: true });
    const buf = Buffer.from(content, 'utf-8');
    await fs.writeFile(absolutePath, buf);
    return {
      storageKey,
      sizeBytes: buf.byteLength,
      sha256: crypto.createHash('sha256').update(buf).digest('hex'),
      absolutePath,
    };
  }

  async readText(storageKey: string): Promise<string> {
    const absolutePath = this.resolve(storageKey);
    return fs.readFile(absolutePath, 'utf-8');
  }

  async exists(storageKey: string): Promise<boolean> {
    try {
      await fs.access(this.resolve(storageKey));
      return true;
    } catch {
      return false;
    }
  }

  private resolve(storageKey: string): string {
    // Prevent path traversal outside storage root.
    const normalized = path.normalize(storageKey).replace(/^([/\\])+/, '');
    const absolute = path.resolve(this.root, normalized);
    if (!absolute.startsWith(this.root)) {
      throw new Error('Invalid storage key');
    }
    return absolute;
  }
}

/**
 * Build the storage implementation selected by STORAGE_DRIVER.
 * Throws at startup when STORAGE_DRIVER=s3 but the S3 config is
 * incomplete, instead of failing on the first file operation.
 */
export function createStorageService(): StorageService {
  if (env.STORAGE_DRIVER === 's3') {
    return new S3StorageService();
  }
  return new LocalStorageService();
}

/** The storage implementation for the configured driver. */
export const storageService = createStorageService();

/** Backwards-compatible direct access to the local implementation. */
export const localStorageService = new LocalStorageService();
