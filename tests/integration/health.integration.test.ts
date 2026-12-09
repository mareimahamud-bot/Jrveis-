import { describe, it, expect } from 'vitest';

// Integration test placeholder that runs without external services.
// Full API integration tests require Postgres + Redis and are run via docker-compose.
// See docs/DEPLOYMENT.md for the full integration test procedure.

describe('integration smoke (no external services)', () => {
  it('core modules import cleanly', async () => {
    const mod = await import('../../src/workflows/task-state-machine');
    expect(mod.TASK_STATUSES.length).toBe(10);
  });

  it('agent definitions file exists and is valid JSON', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const p = path.resolve(process.cwd(), 'src/agents/definitions/agents.json');
    expect(fs.existsSync(p)).toBe(true);
    const data = JSON.parse(fs.readFileSync(p, 'utf-8'));
    expect(data.totalAgents).toBe(500);
  });
});
