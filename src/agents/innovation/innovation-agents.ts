import fs from 'fs';
import path from 'path';

export type InnovationTeamCode = 'A' | 'B' | 'C' | 'D' | 'E';
export type InnovationMode = 'individual' | 'specialist-team' | 'multi-agent-research' | 'creative-competition' | 'full-autonomous' | 'independent-qa-audit';

export interface InnovationAgentSpec {
  id: string; team: InnovationTeamCode; name: string; title: string; expertise: string;
  mandate: string; method: string; systemPrompt: string; reasoningSteps: string[];
  inputField: string; inputFocus: string; outputFields: [string, string, string]; tools: string[];
  permissionBoundary: string; workingMemorySlots: string[]; routingTerms: string[]; kpis: string[];
  inputSchema: Record<string, unknown>; outputSchema: Record<string, unknown>;
}

interface InnovationFile {
  agents: InnovationAgentSpec[];
  teams: Record<InnovationTeamCode, { name: string; mandate: string; color: string }>;
  tools: Record<string, string>;
  modes: Array<{ id: string; label: string; note: string }>;
}

function loadFile(): InnovationFile {
  const candidates = [
    path.resolve(__dirname, 'innovation-agents.json'),
    path.resolve(process.cwd(), 'src/agents/innovation/innovation-agents.json'),
    path.resolve(process.cwd(), 'dist/agents/innovation/innovation-agents.json'),
  ];
  for (const p of candidates) if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf-8')) as InnovationFile;
  throw new Error(`Innovation agents file not found. Tried: ${candidates.join(', ')}`);
}

const data = loadFile();
export const INNOVATION_AGENTS: InnovationAgentSpec[] = data.agents;
export const INNOVATION_TEAMS = data.teams;
export const INNOVATION_TOOL_CATALOG = data.tools;
export const INNOVATION_MODES = data.modes;
export const innovationAgentById = new Map(INNOVATION_AGENTS.map((a) => [`INN-${a.id}`, a]));

export function listInnovationAgents(team?: InnovationTeamCode): InnovationAgentSpec[] {
  return team ? INNOVATION_AGENTS.filter((a) => a.team === team) : [...INNOVATION_AGENTS];
}

const tokens = (text: string) => new Set((text.toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) ?? []).filter((w) => w.length > 2));

/** Route a goal to relevant innovation agents only; never activates all 50 by default. */
export function routeInnovationAgents(goal: string, options: { mode?: InnovationMode; team?: InnovationTeamCode; limit?: number } = {}): InnovationAgentSpec[] {
  const mode = options.mode ?? 'specialist-team';
  const limit = options.limit ?? (mode === 'individual' ? 1 : mode === 'full-autonomous' ? 12 : 6);
  const goalTokens = tokens(goal);
  const scored = INNOVATION_AGENTS
    .filter((a) => !options.team || a.team === options.team)
    .map((agent) => {
      let score = 0;
      for (const term of agent.routingTerms) {
        const tt = [...tokens(term)];
        if (tt.length && tt.every((t) => goalTokens.has(t))) score += tt.length > 1 ? 4 : 3;
        else if (tt.some((t) => goalTokens.has(t))) score += 1;
      }
      for (const t of tokens(`${agent.name} ${agent.expertise}`)) if (goalTokens.has(t)) score += 0.5;
      return { agent, score };
    })
    .sort((a, b) => b.score - a.score || a.agent.id.localeCompare(b.agent.id));
  const selected = scored.filter((s) => s.score > 0).slice(0, limit).map((s) => s.agent);
  // Validation modes always include Quality Director (48) + Chief Intelligence Officer (50).
  if (mode === 'independent-qa-audit' || mode === 'full-autonomous') {
    for (const id of ['48', '50']) {
      const a = INNOVATION_AGENTS.find((x) => x.id === id);
      if (a && !selected.includes(a)) selected.push(a);
    }
  }
  return selected.length ? selected : scored.slice(0, Math.min(limit, 3)).map((s) => s.agent);
}

export interface InnovationScoreInput { originality: number; technical: number; problemSolving: number; userExperience: number; performance: number; scalability: number; }
/** Weighted 100-point rubric from the spec; below 80 requires an improvement cycle. */
export function scoreInnovation(input: InnovationScoreInput): { total: number; passes: boolean; needsImprovementCycle: boolean } {
  const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
  const total = clamp(input.originality, 25) + clamp(input.technical, 20) + clamp(input.problemSolving, 20)
    + clamp(input.userExperience, 15) + clamp(input.performance, 10) + clamp(input.scalability, 10);
  return { total, passes: total >= 80, needsImprovementCycle: total < 80 };
}

export const COLLABORATION_PHASES = ['Understanding','Distributed Intelligence','Parallel Exploration','Intellectual Competition','Evidence-Based Evaluation','Synthesis','Implementation','Independent Validation','Final Delivery'] as const;
