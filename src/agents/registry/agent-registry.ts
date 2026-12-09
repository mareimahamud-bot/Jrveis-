import fs from 'fs';
import path from 'path';

export interface AgentDefinition {
  id: string;
  name: string;
  department: string;
  departmentLabel: string;
  managerId: string;
  role: string;
  scope: string;
  systemInstructions: string;
  capabilities: string[];
  limitations: string[];
  supportedTools: string[];
  preferredModelProvider: string;
  preferredModel: string;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  permissionRequirements: string[];
  memoryConfig: { user: boolean; project: boolean; agent: boolean; shared: boolean; retentionDays: number };
  timeoutMs: number;
  retryPolicy: { maxAttempts: number; backoffMs: number };
  resourceBudget: { maxTokens: number; maxCostUsd: number };
  evaluationCriteria: string[];
  version: string;
  enabled: boolean;
}

export interface AgentRegistryFile {
  schemaVersion: string;
  generatedAt: string;
  totalAgents: number;
  departments: Array<{ code: string; key: string; label: string; managerId: string; agentCount: number }>;
  agents: AgentDefinition[];
}

export class AgentRegistry {
  private agents: AgentDefinition[] = [];
  private byId: Map<string, AgentDefinition> = new Map();
  private loaded = false;
  private loadError: string | null = null;
  private sourcePath: string | null = null;

  load(): void {
    if (this.loaded) return;
    const candidates = [
      path.resolve(__dirname, '../definitions/agents.json'),
      path.resolve(__dirname, '../../agents/definitions/agents.json'),
      path.resolve(process.cwd(), 'src/agents/definitions/agents.json'),
      path.resolve(process.cwd(), 'dist/agents/definitions/agents.json'),
    ];

    for (const p of candidates) {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf-8');
        const parsed = JSON.parse(raw) as AgentRegistryFile;
        this.agents = parsed.agents;
        this.byId = new Map(this.agents.map((a) => [a.id, a]));
        this.loaded = true;
        this.sourcePath = p;
        this.loadError = null;
        return;
      }
    }

    this.loadError = `Agent definitions file not found. Tried: ${candidates.join(', ')}`;
    this.loaded = true; // mark as loaded to avoid repeated scans; list will be empty with error visible
  }

  private ensureLoaded(): void {
    if (!this.loaded) this.load();
  }

  getStatus() {
    this.ensureLoaded();
    return {
      loaded: this.loaded,
      sourcePath: this.sourcePath,
      error: this.loadError,
      total: this.agents.length,
      enabled: this.agents.filter((a) => a.enabled).length,
    };
  }

  listAll(): AgentDefinition[] {
    this.ensureLoaded();
    return this.agents;
  }

  listEnabled(): AgentDefinition[] {
    this.ensureLoaded();
    return this.agents.filter((a) => a.enabled);
  }

  getById(id: string): AgentDefinition | undefined {
    this.ensureLoaded();
    return this.byId.get(id);
  }

  listByDepartment(department: string): AgentDefinition[] {
    this.ensureLoaded();
    return this.agents.filter((a) => a.department === department);
  }

  listByManager(managerId: string): AgentDefinition[] {
    this.ensureLoaded();
    return this.agents.filter((a) => a.managerId === managerId);
  }

  search(query: string): AgentDefinition[] {
    this.ensureLoaded();
    const q = query.toLowerCase();
    return this.agents.filter((a) => {
      const hay = [a.id, a.name, a.department, a.departmentLabel, a.role, a.scope, ...a.capabilities, ...a.supportedTools]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  getDepartments(): Array<{ code: string; key: string; label: string; managerId: string; agentCount: number }> {
    this.ensureLoaded();
    const byKey = new Map<string, { code: string; key: string; label: string; managerId: string; agentCount: number }>();
    for (const a of this.agents) {
      const code = a.id.split('-')[0] ?? '';
      const existing = byKey.get(a.department);
      if (existing) existing.agentCount++;
      else byKey.set(a.department, { code, key: a.department, label: a.departmentLabel, managerId: a.managerId, agentCount: 1 });
    }
    return Array.from(byKey.values()).sort((a, b) => a.code.localeCompare(b.code));
  }

  /**
   * Simple capability-based routing heuristic. Returns top matches.
   * This does NOT execute anything; it only suggests agents.
   */
  route(goal: string, options?: { department?: string; managerId?: string; limit?: number }): AgentDefinition[] {
    this.ensureLoaded();
    const q = goal.toLowerCase();
    const words = q.split(/[^a-z0-9+.#]+/).filter((w) => w.length > 2);
    let pool = this.agents.filter((a) => a.enabled);
    if (options?.department) pool = pool.filter((a) => a.department === options.department);
    if (options?.managerId) pool = pool.filter((a) => a.managerId === options.managerId);

    const scored = pool.map((a) => {
      const hay = `${a.name} ${a.role} ${a.scope} ${a.department} ${a.departmentLabel} ${a.capabilities.join(' ')} ${a.supportedTools.join(' ')}`.toLowerCase();
      let score = 0;
      for (const w of words) {
        if (hay.includes(w)) score += 1;
      }
      // Small boost for exact department keyword matches
      if (q.includes(a.department.replace(/-/g, ' '))) score += 3;
      return { agent: a, score };
    });

    scored.sort((a, b) => b.score - a.score || a.agent.id.localeCompare(b.agent.id));
    const limit = options?.limit ?? 5;
    const filtered = scored.filter((s) => s.score > 0).slice(0, limit);
    return (filtered.length > 0 ? filtered : scored.slice(0, Math.min(limit, 3))).map((s) => s.agent);
  }
}

export const agentRegistry = new AgentRegistry();
