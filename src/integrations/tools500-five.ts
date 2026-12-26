/**
 * Five tools developed from the owner's 500-tool research (2026-12-23),
 * integrated into JRVEIS 2026-12-26. No upstream code vendored: each tool
 * runs as a local CLI on jarves (Debian, no GPU) behind an env-configured
 * binary path, disabled until installed. Arena AI review prompt:
 * docs/TOOLS500_FIVE.md.
 */
export interface Tools500Tool {
  id: string; name: string; repo: string; license: string;
  category: 'coding' | 'data' | 'security' | 'video' | 'ai-gateway';
  envVar: string; defaultBin: string;
  install: string; operations: string[]; approvalGates: string[];
}
export const TOOLS500_FIVE: Tools500Tool[] = [
  { id: 'litellm', name: 'LiteLLM', repo: 'https://github.com/BerriAI/litellm', license: 'MIT', category: 'ai-gateway', envVar: 'LITELLM_BIN', defaultBin: 'litellm', install: 'pip install "litellm[proxy]"', operations: ['proxy_models', 'route_chat'], approvalGates: ['adding a paid provider key'] },
  { id: 'aider', name: 'Aider', repo: 'https://github.com/Aider-AI/aider', license: 'Apache-2.0', category: 'coding', envVar: 'AIDER_BIN', defaultBin: 'aider', install: 'pip install aider-chat', operations: ['edit_repo', 'explain_code'], approvalGates: ['committing changes', 'pushing'] },
  { id: 'duckdb', name: 'DuckDB', repo: 'https://github.com/duckdb/duckdb', license: 'MIT', category: 'data', envVar: 'DUCKDB_BIN', defaultBin: 'duckdb', install: 'pip install duckdb (or CLI binary)', operations: ['sql_query', 'csv_analyze'], approvalGates: [] },
  { id: 'trivy', name: 'Trivy', repo: 'https://github.com/aquasecurity/trivy', license: 'Apache-2.0', category: 'security', envVar: 'TRIVY_BIN', defaultBin: 'trivy', install: 'official install script / apt repo', operations: ['scan_fs', 'scan_image', 'scan_secrets'], approvalGates: ['scanning systems not owned by owner'] },
  { id: 'moviepy', name: 'MoviePy', repo: 'https://github.com/Zulko/moviepy', license: 'MIT', category: 'video', envVar: 'MOVIEPY_PYTHON', defaultBin: 'python3', install: 'pip install moviepy (needs ffmpeg)', operations: ['render_clip', 'trim', 'caption'], approvalGates: ['publishing rendered video'] },
];
export function tools500Command(id: string, args: string[], env: NodeJS.ProcessEnv = process.env): string[] {
  const tool = TOOLS500_FIVE.find((t) => t.id === id);
  if (!tool) throw new Error(`unknown tools500 tool: ${id}`);
  const bin = env[tool.envVar] || tool.defaultBin;
  return id === 'moviepy' ? [bin, '-m', 'moviepy', ...args] : [bin, ...args];
}
