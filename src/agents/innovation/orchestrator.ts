import { INNOVATION_AGENTS, routeInnovationAgents, type InnovationMode, type InnovationTeamCode } from './innovation-agents';
import { executeSpecialist, scoreInnovationOutputs, type AgentOutput } from './runner';

export interface InnovationTaskResult {
  status: 'completed' | 'partial' | 'failed';
  selectedAgents: string[]; outputs: AgentOutput[];
  failedAgents: Array<{ agentId: string; error: string }>;
  score: ReturnType<typeof scoreInnovationOutputs>;
  improvementApplied: boolean; summary: string;
}

/** Real in-process execution: routed draft agents -> peer review (48) -> synthesis (49) -> decision (50).
 * Deterministic internal engine from the ecosystem package; no LLM/provider call is claimed. */
export function executeInnovationTask(prompt: string, options: { mode?: InnovationMode; team?: InnovationTeamCode; context?: string } = {}): InnovationTaskResult {
  const mode = options.mode ?? 'specialist-team';
  const selected = routeInnovationAgents(prompt, { mode, team: options.team });
  const outputs: AgentOutput[] = []; const failed: InnovationTaskResult['failedAgents'] = [];
  const run = (spec: (typeof INNOVATION_AGENTS)[number], phase: 'draft'|'review'|'synthesis'|'decision'|'improvement', peers: AgentOutput[]) => {
    try { outputs.push(executeSpecialist(spec, { prompt, context: options.context, phase, grantedTools: spec.tools, peerArtifacts: peers })); }
    catch (e) { failed.push({ agentId: spec.id, error: e instanceof Error ? e.message : String(e) }); }
  };
  for (const spec of selected) run(spec, 'draft', []);
  if (mode !== 'individual') {
    for (const id of ['48', '49', '50']) {
      const spec = INNOVATION_AGENTS.find((a) => a.id === id)!;
      if (!outputs.some((o) => o.agentId === id)) run(spec, id === '48' ? 'review' : id === '49' ? 'synthesis' : 'decision', [...outputs]);
    }
  }
  let score = scoreInnovationOutputs(outputs, 0);
  let improvementApplied = false;
  // Improvement cycle (<80): a team-only run is structurally missing other
  // teams' evidence, so re-running the synthesizer alone cannot close the
  // gap. Recruit the missing gap-filling specialists instead — accessibility
  // (19), architecture (21), QA (30), security (26), evidence (31), failure
  // simulation (45), design system (20), UX (13) — then re-review, re-
  // synthesize and re-decide on the enlarged artifact set. Max 2 passes.
  const GAP_FILLERS = ['19', '21', '30', '26', '31', '45', '20', '13', '37', '39', '36', '44'];
  for (let pass = 1; pass <= 2 && score.needsImprovement && mode !== 'individual'; pass++) {
    const present = new Set(outputs.map((o) => o.agentId));
    const recruits = GAP_FILLERS.filter((id) => !present.has(id)).slice(0, 6);
    if (!recruits.length) break;
    improvementApplied = true;
    for (const id of recruits) {
      const spec = INNOVATION_AGENTS.find((a) => a.id === id)!;
      run(spec, 'improvement', [...outputs]);
    }
    for (const id of ['48', '49', '50']) {
      const spec = INNOVATION_AGENTS.find((a) => a.id === id)!;
      run(spec, id === '48' ? 'review' : id === '49' ? 'synthesis' : 'decision', [...outputs]);
    }
    score = scoreInnovationOutputs(outputs, pass);
  }
  const decision = [...outputs].reverse().find((o) => o.agentId === '50');
  return {
    status: failed.length === 0 && outputs.length ? 'completed' : outputs.length ? 'partial' : 'failed',
    selectedAgents: selected.map((a) => `INN-${a.id}`), outputs, failedAgents: failed, score, improvementApplied,
    summary: decision?.recommendation ?? outputs[outputs.length - 1]?.recommendation ?? 'No agent output produced.',
  };
}
