import { describe, it, expect } from 'vitest';
import { buildBaselinePlan } from '../../src/jarvis/planning/planner';

describe('security basics', () => {
  it('planner marks external send actions as requiring approval', () => {
    const plan = buildBaselinePlan({ goal: 'Send an email to customer and schedule a meeting', availableTools: [] });
    const sensitive = plan.steps.filter((s) => s.requiresApproval);
    expect(sensitive.length).toBeGreaterThan(0);
  });

  it('planner never claims missing tools are available', () => {
    const plan = buildBaselinePlan({ goal: 'Generate a video and post it', availableTools: [] });
    expect(plan.missingTools.length).toBeGreaterThan(0);
    expect(plan.missingTools).toContain('video-generation');
  });

  it('planner includes safety risks/assumptions', () => {
    const plan = buildBaselinePlan({ goal: 'Build an app', availableTools: [] });
    expect(plan.risks.some((r) => r.toLowerCase().includes('fabricated') || r.toLowerCase().includes('missing'))).toBe(true);
  });
});
