import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import { LocalStorageService } from '../../src/files/storage.service';

const tmpRoot = path.resolve(process.cwd(), 'tmp-test-storage');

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
