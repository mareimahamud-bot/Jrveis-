import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
describe('harmonization contracts', () => {
  it('shared schemas exist and parse', () => {
    for (const f of ['contracts/health.schema.json','contracts/task-envelope.schema.json'])
      expect(JSON.parse(fs.readFileSync(f,'utf8')).title).toBeTruthy();
  });
  it('compose wires gerviz-engine', () => {
    const c = fs.readFileSync('docker-compose.yml','utf8');
    expect(c).toContain('gerviz-engine:'); expect(c).toContain('GERVIZ_ENGINE_URL');
  });
});
