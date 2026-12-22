import { describe, expect, it } from 'vitest';
import { TEN_PROJECTS, getTenProject, requiredEnvVars } from '../src/integrations/ten-projects.js';
import {
  agentReachCommand,
  memPalaceSearch,
  sendViaOpenClaw,
  tenProjectStatus,
  triggerN8nWorkflow,
} from '../src/integrations/ten-project-adapters.js';
import { integrationRegistry } from '../src/integrations/integration-registry.js';

describe('ten-project catalog', () => {
  it('has exactly the 10 roles, in order, with unique ids', () => {
    expect(TEN_PROJECTS).toHaveLength(10);
    expect(TEN_PROJECTS.map((p) => p.role)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(new Set(TEN_PROJECTS.map((p) => p.id)).size).toBe(10);
  });

  it('every project has verified repos with https urls and a license', () => {
    for (const p of TEN_PROJECTS) {
      expect(p.repos.length).toBeGreaterThanOrEqual(1);
      for (const r of p.repos) {
        expect(r.url).toBe(`https://github.com/${r.fullName}`);
        expect(r.license.length).toBeGreaterThan(0);
      }
      expect(p.approvalGates.length).toBeGreaterThan(0);
    }
  });

  it('handoffs only point at known project ids', () => {
    const ids = new Set(TEN_PROJECTS.map((p) => p.id));
    for (const p of TEN_PROJECTS) {
      for (const h of p.handsOffTo) expect(ids.has(h)).toBe(true);
    }
  });

  it('n8n fair-code and anthropic per-skill license notes are recorded', () => {
    expect(getTenProject('n8n')?.licenseNote).toMatch(/fair-code/);
    expect(getTenProject('anthropic-skills')?.licenseNote).toMatch(/Apache-2\.0/);
  });

  it('all ten are registered in the integration registry', () => {
    for (const p of TEN_PROJECTS) {
      expect(integrationRegistry.get(p.id), p.id).toBeDefined();
    }
  });

  it('adapter-ready projects declare their env vars', () => {
    expect(requiredEnvVars()).toEqual(
      expect.arrayContaining([
        'AGENT_REACH_BIN',
        'N8N_WEBHOOK_BASE_URL',
        'OPENCLAW_GATEWAY_URL',
        'MEMPALACE_URL',
      ]),
    );
  });
});

describe('ten-project adapters (disabled by default)', () => {
  it('report not-configured instead of calling out', async () => {
    const boom = () => { throw new Error('must not be called'); };
    expect((await triggerN8nWorkflow('x', {}, boom as never)).ok).toBe(false);
    expect((await sendViaOpenClaw('whatsapp', '1', 'hi', boom as never)).ok).toBe(false);
    expect((await memPalaceSearch('q', boom as never)).ok).toBe(false);
  });

  it('status shows everything disabled without env', () => {
    expect(Object.values(tenProjectStatus()).every((v) => v === false)).toBe(true);
  });

  it('builds an agent-reach command without shelling out', () => {
    expect(agentReachCommand('web', 'read', ['https://example.com'])).toEqual([
      'agent-reach', 'web', 'read', 'https://example.com',
    ]);
  });
});
