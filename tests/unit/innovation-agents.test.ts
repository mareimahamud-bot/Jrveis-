import { describe, it, expect } from 'vitest';
import { INNOVATION_AGENTS, listInnovationAgents, routeInnovationAgents, scoreInnovation, innovationAgentById } from '../../src/agents/innovation/innovation-agents';
import { AgentRegistry } from '../../src/agents/registry/agent-registry';

describe('50 innovation agents', () => {
  it('has 50 agents, 10 per team A-E, unique names/prompts', () => {
    expect(INNOVATION_AGENTS.length).toBe(50);
    for (const team of ['A','B','C','D','E'] as const) expect(listInnovationAgents(team).length).toBe(10);
    expect(new Set(INNOVATION_AGENTS.map((a) => a.name)).size).toBe(50);
    expect(new Set(INNOVATION_AGENTS.map((a) => a.systemPrompt)).size).toBe(50);
    expect(innovationAgentById.get('INN-01')?.name).toBe('Pattern Breaker');
    expect(innovationAgentById.get('INN-50')?.name).toBe('Chief Intelligence Officer');
  });
  it('is merged into main registry as INN-01..INN-50 (550 total)', () => {
    const r = new AgentRegistry(); r.load();
    expect(r.getStatus().total).toBe(550);
    expect(r.getById('INN-50')?.name).toBe('Chief Intelligence Officer');
    expect(r.listByDepartment('innovation-radical-thinking').length).toBe(10);
  });
  it('routes relevant agents without activating all 50', () => {
    const routed = routeInnovationAgents('design an unconventional accessible interface with original typography');
    expect(routed.length).toBeGreaterThan(0); expect(routed.length).toBeLessThan(50);
    expect(routed.some((a) => a.team === 'B')).toBe(true);
    const audit = routeInnovationAgents('audit quality and final decision', { mode: 'independent-qa-audit' });
    expect(audit.some((a) => a.id === '48')).toBe(true);
    expect(audit.some((a) => a.id === '50')).toBe(true);
  });
  it('scores with 100-point rubric and 80 gate', () => {
    expect(scoreInnovation({originality:25,technical:20,problemSolving:20,userExperience:15,performance:10,scalability:10}).total).toBe(100);
    expect(scoreInnovation({originality:10,technical:10,problemSolving:10,userExperience:10,performance:5,scalability:5}).needsImprovementCycle).toBe(true);
  });
});
