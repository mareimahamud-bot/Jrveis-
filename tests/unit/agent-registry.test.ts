import { describe, it, expect } from 'vitest';
import { AgentRegistry } from '../../src/agents/registry/agent-registry';
import path from 'path';

describe('agent registry', () => {
  it('loads 500 agents from definitions', () => {
    const registry = new AgentRegistry();
    // Force load by pointing CWD resolution via default candidates; test runs from project root.
    registry.load();
    const status = registry.getStatus();
    expect(status.total).toBe(500);
    expect(status.enabled).toBe(500);
    expect(status.error).toBeNull();
  });

  it('has 25 departments and 6 managers', () => {
    const registry = new AgentRegistry();
    registry.load();
    const departments = registry.getDepartments();
    expect(departments.length).toBe(25);
    const managers = new Set(departments.map((d) => d.managerId));
    expect(managers.size).toBe(6);
    expect(Array.from(managers).sort()).toEqual([
      'automation-manager',
      'business-manager',
      'creative-manager',
      'data-manager',
      'development-manager',
      'research-manager',
    ]);
  });

  it('can find agent by id and by department', () => {
    const registry = new AgentRegistry();
    registry.load();
    const a01 = registry.getById('A-01');
    expect(a01?.name).toBe('Frontend Engineer');
    const research = registry.listByDepartment('scientific-research');
    expect(research.length).toBe(20);
  });

  it('routes goals to relevant agents', () => {
    const registry = new AgentRegistry();
    registry.load();
    const matches = registry.route('build a secure REST API with database and tests', { limit: 5 });
    expect(matches.length).toBeGreaterThan(0);
    const ids = matches.map((m) => m.id);
    // Should include some software engineering agents
    expect(matches.some((m) => m.department === 'software-engineering' || m.department === 'web-application-development')).toBe(true);
  });
});
