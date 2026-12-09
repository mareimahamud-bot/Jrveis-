import { z } from 'zod';

export const planStepSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  department: z.string().optional(),
  agentId: z.string().optional(),
  dependsOn: z.array(z.string()).default([]),
  requiresApproval: z.boolean().default(false),
  requiredTools: z.array(z.string()).default([]),
  acceptanceCriteria: z.array(z.string()).default([]),
});

export const executionPlanSchema = z.object({
  goal: z.string(),
  summary: z.string(),
  mode: z.enum(['personal_assistant', 'project_manager', 'autonomous_execution']),
  steps: z.array(planStepSchema),
  risks: z.array(z.string()).default([]),
  assumptions: z.array(z.string()).default([]),
  missingTools: z.array(z.string()).default([]),
  estimatedParallelGroups: z.array(z.array(z.string())).default([]),
});

export type PlanStep = z.infer<typeof planStepSchema>;
export type ExecutionPlan = z.infer<typeof executionPlanSchema>;

/**
 * Deterministic baseline planner (Phase 2 foundation).
 *
 * This planner produces a structured, auditable plan without calling an LLM.
 * When an LLM provider is configured, JarvisService can ask the provider to
 * generate/augment the plan; the output must still be validated against this schema.
 *
 * IMPORTANT: This does NOT fabricate tool availability or execution results.
 */
export function buildBaselinePlan(input: {
  goal: string;
  mode?: ExecutionPlan['mode'];
  availableTools?: string[];
}): ExecutionPlan {
  const goal = input.goal.trim();
  const mode = input.mode ?? inferMode(goal);
  const availableTools = new Set((input.availableTools ?? []).map((t) => t.toLowerCase()));

  const steps: PlanStep[] = [];
  const lower = goal.toLowerCase();

  // Always start with intent analysis.
  steps.push({
    id: 'step-1',
    title: 'Analyze request and constraints',
    description: `JARVIS analyzes the user request, identifies constraints, required outputs, and safety/approval requirements. Goal: ${goal}`,
    department: 'ai-orchestration-quality',
    agentId: 'Y-01',
    dependsOn: [],
    requiresApproval: false,
    requiredTools: [],
    acceptanceCriteria: ['Intent and deliverables are explicit', 'Risks and missing capabilities are identified'],
  });

  // Heuristic routing for common request types.
  if (/(research|paper|study|literature|source|cite|evidence)/.test(lower)) {
    steps.push({
      id: 'step-2',
      title: 'Research and source gathering',
      description: 'Gather relevant sources, verify credibility, extract evidence, and preserve citations/metadata.',
      department: 'scientific-research',
      agentId: 'I-01',
      dependsOn: ['step-1'],
      requiresApproval: false,
      requiredTools: requiredOrMissing(['web-search', 'document-reader'], availableTools),
      acceptanceCriteria: ['Sources are cited with metadata', 'Uncertainty and limitations are stated'],
    });
  }

  if (/(build|app|website|api|backend|frontend|software|code|database)/.test(lower)) {
    steps.push({
      id: 'step-3',
      title: 'Architecture and implementation plan',
      description: 'Design the solution architecture, modules, data model, and implementation steps; identify required integrations.',
      department: 'software-engineering',
      agentId: 'A-11',
      dependsOn: ['step-1'],
      requiresApproval: false,
      requiredTools: [],
      acceptanceCriteria: ['Architecture and interfaces are defined', 'Dependencies and risks are listed'],
    });
    steps.push({
      id: 'step-4',
      title: 'Implementation in isolated workspace',
      description: 'Implement the requested software artifacts in an isolated workspace/sandbox. Do not execute untrusted generated code on the host.',
      department: 'software-engineering',
      agentId: 'A-03',
      dependsOn: ['step-3'],
      requiresApproval: false,
      requiredTools: requiredOrMissing(['workspace', 'sandbox-runner'], availableTools),
      acceptanceCriteria: ['Artifacts are created', 'Build/test commands are documented', 'No unsafe host execution'],
    });
    steps.push({
      id: 'step-5',
      title: 'Testing and security review',
      description: 'Run automated tests and security/static checks where available; report results honestly.',
      department: 'software-engineering',
      agentId: 'A-12',
      dependsOn: ['step-4'],
      requiresApproval: false,
      requiredTools: requiredOrMissing(['sandbox-runner'], availableTools),
      acceptanceCriteria: ['Tests executed or limitations reported', 'Security issues flagged'],
    });
  }

  if (/(image|logo|design|illustration|brand)/.test(lower)) {
    steps.push({
      id: 'step-6',
      title: 'Creative production plan',
      description: 'Define visual direction and produce assets using a configured image provider. Do not claim generation without a real provider.',
      department: 'graphic-design',
      agentId: 'C-01',
      dependsOn: ['step-1'],
      requiresApproval: false,
      requiredTools: requiredOrMissing(['image-generation'], availableTools),
      acceptanceCriteria: ['Provider is configured or missing-tool request is raised', 'Assets stored with metadata'],
    });
  }

  if (/(video|animation|motion)/.test(lower)) {
    steps.push({
      id: 'step-7',
      title: 'Video production plan',
      description: 'Plan storyboard/scenes and use a configured video provider for generation/editing.',
      department: 'video-production',
      agentId: 'F-01',
      dependsOn: ['step-1'],
      requiresApproval: false,
      requiredTools: requiredOrMissing(['video-generation'], availableTools),
      acceptanceCriteria: ['Provider is configured or missing-tool request is raised', 'Outputs tracked by job id'],
    });
  }

  if (/(email|send|message|schedule|calendar)/.test(lower)) {
    steps.push({
      id: 'step-8',
      title: 'Communication workflow (approval-gated)',
      description: 'Draft the communication and request explicit user approval before sending or modifying external state.',
      department: 'email-communication',
      agentId: 'T-02',
      dependsOn: ['step-1'],
      requiresApproval: true,
      requiredTools: requiredOrMissing(['gmail', 'outlook', 'calendar'], availableTools),
      acceptanceCriteria: ['Draft prepared', 'Approval captured before send', 'Audit log written'],
    });
  }

  // Final assembly/validation step.
  const lastDeps = steps.filter((s) => s.id !== 'step-1').map((s) => s.id);
  steps.push({
    id: `step-${steps.length + 1}`,
    title: 'Validate and assemble final result',
    description: 'JARVIS validates outputs, resolves conflicts, records limitations, and assembles a coherent response for the user.',
    department: 'ai-orchestration-quality',
    agentId: 'Y-05',
    dependsOn: lastDeps.length > 0 ? lastDeps : ['step-1'],
    requiresApproval: false,
    requiredTools: [],
    acceptanceCriteria: ['Result is coherent', 'Limitations and next actions are explicit'],
  });

  const missingTools = Array.from(
    new Set(
      steps.flatMap((s) => s.requiredTools).filter((t) => !availableTools.has(t.toLowerCase()) && t.length > 0),
    ),
  );

  return {
    goal,
    summary: `Baseline plan for: ${goal}`,
    mode,
    steps,
    risks: [
      'External providers/tools may not be connected; missing capabilities must be requested, not fabricated.',
      'Sensitive actions require explicit approval and audit logging.',
    ],
    assumptions: [
      'User has provided sufficient intent for an initial plan; clarifications may be requested.',
    ],
    missingTools,
    estimatedParallelGroups: computeParallelGroups(steps),
  };
}

function inferMode(goal: string): ExecutionPlan['mode'] {
  const lower = goal.toLowerCase();
  if (/(project|build|create.*system|platform|launch|end-to-end)/.test(lower)) return 'project_manager';
  if (/(run|automate|execute|monitor|in background)/.test(lower)) return 'autonomous_execution';
  return 'personal_assistant';
}

function requiredOrMissing(tools: string[], available: Set<string>): string[] {
  // We list required tools; missing ones are surfaced in plan.missingTools.
  return tools;
}

function computeParallelGroups(steps: PlanStep[]): string[][] {
  // Simple levelization by dependencies.
  const remaining = new Map(steps.map((s) => [s.id, new Set(s.dependsOn)]));
  const done = new Set<string>();
  const groups: string[][] = [];
  while (remaining.size > 0) {
    const ready: string[] = [];
    for (const [id, deps] of remaining.entries()) {
      const unmet = Array.from(deps).filter((d) => !done.has(d));
      if (unmet.length === 0) ready.push(id);
    }
    if (ready.length === 0) {
      // Cycle or unresolved dependency; break to avoid infinite loop.
      groups.push(Array.from(remaining.keys()));
      break;
    }
    groups.push(ready);
    for (const id of ready) {
      remaining.delete(id);
      done.add(id);
    }
  }
  return groups;
}
