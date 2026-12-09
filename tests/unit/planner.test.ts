import { describe, it, expect } from 'vitest';
import { buildBaselinePlan } from '../../src/jarvis/planning/planner';

describe('baseline planner', () => {
  it('creates a structured plan for a software request', () => {
    const plan = buildBaselinePlan({ goal: 'Build a REST API for tasks', availableTools: ['workspace'] });
    expect(plan.goal).toContain('REST API');
    expect(plan.mode).toBe('project_manager');
    expect(plan.steps.length).toBeGreaterThan(2);
    expect(plan.steps[0].id).toBe('step-1');
    expect(plan.estimatedParallelGroups.length).toBeGreaterThan(0);
  });

  it('flags missing tools honestly', () => {
    const plan = buildBaselinePlan({ goal: 'Generate an image logo for my brand', availableTools: [] });
    expect(plan.missingTools).toContain('image-generation');
  });

  it('marks communication actions as requiring approval', () => {
    const plan = buildBaselinePlan({ goal: 'Send an email to the team about the release', availableTools: [] });
    const emailStep = plan.steps.find((s) => s.title.toLowerCase().includes('communication'));
    expect(emailStep).toBeTruthy();
    expect(emailStep?.requiresApproval).toBe(true);
  });

  it('includes validation/assembly step', () => {
    const plan = buildBaselinePlan({ goal: 'Research the latest battery technologies', availableTools: [] });
    const last = plan.steps[plan.steps.length - 1];
    expect(last.title.toLowerCase()).toContain('validate');
  });
});
