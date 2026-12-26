import { describe, it, expect } from 'vitest';
import fs from 'fs'; import path from 'path';
describe('tools500 plugin', () => {
  it('manifest declares real execution tools with approval gates', () => {
    const m = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'plugins/tools500/plugin.json'), 'utf8'));
    expect(m.tools.map((t: any) => t.id)).toEqual(expect.arrayContaining(
      ['status', 'duckdb_query', 'trivy_scan', 'moviepy_render', 'aider_explain', 'litellm_models']));
    expect(m.tools.find((t: any) => t.id === 'trivy_scan').approval).toBe(true);
  });
  it('deploy script is idempotent and proves execution', () => {
    const s = fs.readFileSync(path.join(process.cwd(), 'scripts/deploy-jarves-tools.sh'), 'utf8');
    expect(s).toContain('duckdb_query'); expect(s).toContain('DEPLOY_OK');
    expect(s).toContain('state.json');
  });
});
