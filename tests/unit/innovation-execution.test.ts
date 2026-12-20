import { describe, it, expect } from 'vitest';
import { INNOVATION_AGENTS } from '../../src/agents/innovation/innovation-agents';
import { executeSpecialist } from '../../src/agents/innovation/runner';
import { executeInnovationTask } from '../../src/agents/innovation/orchestrator';

const TEAM_TASKS: Record<string, string> = {
  A: 'Our freelance marketplace homepage is generic with conventional hero, three cards and gradient buttons. Break the pattern, invent an unconventional original concept, challenge assumptions, and propose a reversible experiment. Must keep Managed Services prominent and cannot use purple gradients.',
  B: 'Design an experimental accessible Android interface for JRVEIS with distinctive typography, color system, motion with reduced-motion alternative, spatial layout and visual storytelling. Users add API keys securely in the UI; keys must never show in plain text.',
  C: 'Build a secure scalable multi-agent backend architecture with APIs, database, automation, performance budget, integration, QA tests and failure recovery. Must not deploy without approval and cannot expose secrets.',
  D: 'Research market opportunity for an Egyptian freelance marketplace serving foreign clients: competitors, business strategy, user behavior, trends, risks and evidence gaps. Separate verified facts from hypotheses.',
  E: 'Prototype and validate the JRVEIS 50-agent ecosystem: generate multiple concepts, fuse disciplines, simulate failures, check ethics, challenge quality, synthesize a decision with accountable next step.',
};

describe('50 innovation agents actually execute', () => {
  it('every agent executes its team task with artifact + tool receipts', () => {
    const findings = new Set<string>();
    for (const spec of INNOVATION_AGENTS) {
      const out = executeSpecialist(spec, { prompt: TEAM_TASKS[spec.team]!, phase: 'draft', grantedTools: spec.tools });
      expect(out.agentId).toBe(spec.id);
      expect(out.method).toBe(spec.method);
      for (const f of spec.outputFields) expect(out.artifact[f]?.length).toBeGreaterThan(20);
      expect(out.toolReceipts.length).toBe(spec.tools.length);
      expect(out.toolReceipts.every((r) => r.status === 'executed' && r.observations.length > 0)).toBe(true);
      expect(out.finding.length).toBeGreaterThan(20);
      findings.add(out.finding);
    }
    expect(findings.size).toBeGreaterThanOrEqual(45); // differentiated, not identical templates
  });
  it('each team orchestrates draft->review->synthesis->decision', () => {
    for (const team of ['A','B','C','D','E'] as const) {
      const r = executeInnovationTask(TEAM_TASKS[team]!, { team, mode: 'specialist-team' });
      expect(r.status).toBe('completed');
      expect(r.failedAgents).toEqual([]);
      expect(r.outputs.some((o) => o.agentId === '48')).toBe(true);
      expect(r.outputs.some((o) => o.agentId === '49')).toBe(true);
      expect(r.outputs.some((o) => o.agentId === '50')).toBe(true);
      expect(r.score.total).toBeGreaterThan(0);
      expect(r.summary.length).toBeGreaterThan(10);
      // Improvement cycle must actually close the <80 gap by recruiting
      // cross-team gap-fillers, not just re-run the synthesizer.
      expect(r.score.total).toBeGreaterThanOrEqual(80);
      expect(r.score.needsImprovement).toBe(false);
    }
  });
});
