/**
 * Ten-project company integration layer (owner-approved 2026-12-22).
 *
 * Source: https://youtu.be/ZzATlqDJ4OE and https://7lol.online/office
 * Every repository below was verified against the GitHub API on 2026-12-22.
 * No upstream code is vendored here: skill packs are referenced, heavy
 * services run externally behind env-configured adapters, and Three.js /
 * Agent Floor are front-end references. See docs/INTEGRATIONS_10.md.
 */

export type IntegrationKind =
  | 'cli-tool' // local CLI invoked by an agent (not bundled)
  | 'skill-pack' // SKILL.md folders loaded by a coding agent (referenced, not copied)
  | 'external-service' // separate process reached over HTTP/webhook
  | 'mcp-server' // Model Context Protocol server
  | 'library' // npm library for the web UI
  | 'ui-reference'; // front-end app pattern to adapt, not embed wholesale

export interface TenProject {
  /** Role number in the video (1..10). */
  role: number;
  roleAr: string;
  roleEn: string;
  id: string;
  name: string;
  repos: { fullName: string; url: string; license: string }[];
  kind: IntegrationKind;
  /** How JRVEIS actually talks to it. */
  adapter: string;
  /** Env vars that enable/configure it (empty = no config, reference only). */
  envVars: string[];
  /** JRVEIS department/agent area that owns this role. */
  ownerArea: string;
  /** Actions that must stop for owner approval ("موافق") before running. */
  approvalGates: string[];
  /** Roles this one hands work to. */
  handsOffTo: string[];
  licenseNote: string;
  status: 'adapter-ready' | 'reference-only';
}

export const TEN_PROJECTS: TenProject[] = [
  {
    role: 1, roleAr: 'الباحث', roleEn: 'Researcher', id: 'agent-reach',
    name: 'Agent Reach',
    repos: [{ fullName: 'Panniantong/Agent-Reach', url: 'https://github.com/Panniantong/Agent-Reach', license: 'MIT' }],
    kind: 'cli-tool',
    adapter: 'Python CLI (`agent-reach <channel> <action>`) invoked by research agents; read-only search/read across web, X, Reddit, YouTube, GitHub. Not bundled; install separately on the host that runs research.',
    envVars: ['AGENT_REACH_BIN'],
    ownerArea: 'research',
    approvalGates: ['using logged-in platform sessions', 'any non-read action'],
    handsOffTo: ['ui-ux-pro-max', 'marketing-skills'],
    licenseNote: 'MIT. Platform ToS still apply to scraped sources.',
    status: 'adapter-ready',
  },
  {
    role: 2, roleAr: 'المصمم', roleEn: 'Designer', id: 'ui-ux-pro-max',
    name: 'UI UX Pro Max Skill',
    repos: [{ fullName: 'nextlevelbuilder/ui-ux-pro-max-skill', url: 'https://github.com/nextlevelbuilder/ui-ux-pro-max-skill', license: 'MIT' }],
    kind: 'skill-pack',
    adapter: 'SKILL.md design-intelligence pack loaded by coding agents before UI work (styles, palettes, typography, design-system generator via `uipro` CLI). Referenced, not copied.',
    envVars: [],
    ownerArea: 'design',
    approvalGates: ['publishing a new visual identity'],
    handsOffTo: ['impeccable'],
    licenseNote: 'MIT (basic edition; premium tier is separate).',
    status: 'reference-only',
  },
  {
    role: 3, roleAr: 'المدير الفني', roleEn: 'Art Director', id: 'impeccable',
    name: 'Impeccable',
    repos: [{ fullName: 'pbakaus/impeccable', url: 'https://github.com/pbakaus/impeccable', license: 'Apache-2.0' }],
    kind: 'skill-pack',
    adapter: 'Design-vocabulary skill for coding agents (critique/audit/polish commands) reviewing designer output before a client sees it. Referenced, not copied.',
    envVars: [],
    ownerArea: 'design',
    approvalGates: ['approving client-facing visuals'],
    handsOffTo: ['marketing-skills'],
    licenseNote: 'Apache-2.0.',
    status: 'reference-only',
  },
  {
    role: 4, roleAr: 'التسويق', roleEn: 'Marketing', id: 'marketing-skills',
    name: 'Marketing Skills',
    repos: [{ fullName: 'coreyhaines31/marketingskills', url: 'https://github.com/coreyhaines31/marketingskills', license: 'MIT' }],
    kind: 'skill-pack',
    adapter: 'Marketing SKILL.md pack (CRO, copywriting, SEO, analytics, growth) loaded by marketing agents. Referenced, not copied.',
    envVars: [],
    ownerArea: 'marketing',
    approvalGates: ['publishing posts/ads', 'any ad spend', 'outreach to clients'],
    handsOffTo: ['anthropic-skills'],
    licenseNote: 'MIT.',
    status: 'reference-only',
  },
  {
    role: 5, roleAr: 'التشغيل', roleEn: 'Operations', id: 'n8n',
    name: 'n8n + n8n-mcp',
    repos: [
      { fullName: 'n8n-io/n8n', url: 'https://github.com/n8n-io/n8n', license: 'Sustainable Use License (fair-code)' },
      { fullName: 'czlonkowski/n8n-mcp', url: 'https://github.com/czlonkowski/n8n-mcp', license: 'MIT' },
    ],
    kind: 'external-service',
    adapter: 'External workflow-automation service. JRVEIS triggers workflows via webhook (N8N_WEBHOOK_BASE_URL) and agents manage workflows through the n8n-mcp MCP server. Optional compose profile in docker-compose.integrations.yml; not started by default.',
    envVars: ['N8N_WEBHOOK_BASE_URL', 'N8N_API_KEY'],
    ownerArea: 'operations',
    approvalGates: ['sending messages to clients', 'deleting records', 'spending money'],
    handsOffTo: ['anthropic-skills'],
    licenseNote: 'n8n is fair-code: run it for your own business, do not resell/host it as a service. n8n-mcp is MIT.',
    status: 'adapter-ready',
  },
  {
    role: 6, roleAr: 'المحاسب', roleEn: 'Accountant', id: 'anthropic-skills',
    name: 'Anthropic Skills (documents)',
    repos: [{ fullName: 'anthropics/skills', url: 'https://github.com/anthropics/skills', license: 'Apache-2.0 (per skill)' }],
    kind: 'skill-pack',
    adapter: 'Document skills (xlsx/docx/pdf/pptx) for invoices, order sheets and reports, loaded by finance agents. Referenced, not copied; check each skill folder license before reuse.',
    envVars: [],
    ownerArea: 'finance',
    approvalGates: ['issuing invoices', 'changing prices/discounts', 'payments'],
    handsOffTo: [],
    licenseNote: 'No root license; README states skills are Apache-2.0. Verify per-folder before copying anything.',
    status: 'reference-only',
  },
  {
    role: 7, roleAr: 'السكرتير', roleEn: 'Secretary', id: 'openclaw',
    name: 'OpenClaw',
    repos: [{ fullName: 'openclaw/openclaw', url: 'https://github.com/openclaw/openclaw', license: 'MIT' }],
    kind: 'external-service',
    adapter: 'External personal-assistant gateway (WhatsApp/messaging channels). JRVEIS talks to it over HTTP (OPENCLAW_GATEWAY_URL + token). Needs its own WhatsApp number, never the owner personal number. Not installed by default.',
    envVars: ['OPENCLAW_GATEWAY_URL', 'OPENCLAW_GATEWAY_TOKEN'],
    ownerArea: 'communications',
    approvalGates: ['sending any client message', 'publishing'],
    handsOffTo: ['n8n', 'anthropic-skills'],
    licenseNote: 'MIT.',
    status: 'adapter-ready',
  },
  {
    role: 8, roleAr: 'الذاكرة', roleEn: 'Memory', id: 'mempalace',
    name: 'MemPalace',
    repos: [{ fullName: 'MemPalace/mempalace', url: 'https://github.com/MemPalace/mempalace', license: 'MIT' }],
    kind: 'external-service',
    adapter: 'External Python memory service; JRVEIS stores/searches long-term memory over HTTP (MEMPALACE_URL) when configured, otherwise JRVEIS built-in memory stays authoritative. Install first (per the office guide) so everything after it is remembered.',
    envVars: ['MEMPALACE_URL', 'MEMPALACE_API_KEY'],
    ownerArea: 'memory',
    approvalGates: ['deleting memories'],
    handsOffTo: [],
    licenseNote: 'MIT.',
    status: 'adapter-ready',
  },
  {
    role: 9, roleAr: 'الموارد البشرية', roleEn: 'HR', id: 'agency-agents',
    name: 'Agency Agents',
    repos: [{ fullName: 'msitarzewski/agency-agents', url: 'https://github.com/msitarzewski/agency-agents', license: 'MIT' }],
    kind: 'skill-pack',
    adapter: 'Catalog of specialist agent personas used as hiring templates for JRVEIS 550-agent registry: HR proposes a persona, owner approves before it is added. Referenced, not copied wholesale.',
    envVars: [],
    ownerArea: 'hr',
    approvalGates: ['adding/activating any new agent'],
    handsOffTo: [],
    licenseNote: 'MIT.',
    status: 'reference-only',
  },
  {
    role: 10, roleAr: 'المكتب', roleEn: 'Office', id: 'agent-floor',
    name: 'Agent Floor + Three.js',
    repos: [
      { fullName: 'develop212/agent-floor', url: 'https://github.com/develop212/agent-floor', license: 'MIT' },
      { fullName: 'mrdoob/three.js', url: 'https://github.com/mrdoob/three.js', license: 'MIT' },
    ],
    kind: 'ui-reference',
    adapter: '3D office visualization pattern for the JRVEIS web UI: every agent gets a desk/character, status and pending approvals visible. Adapt the pattern with Three.js in web/; do not embed the upstream app wholesale.',
    envVars: [],
    ownerArea: 'interface',
    approvalGates: ['publishing the interface publicly'],
    handsOffTo: [],
    licenseNote: 'Both MIT.',
    status: 'reference-only',
  },
];

export function getTenProject(id: string): TenProject | undefined {
  return TEN_PROJECTS.find((p) => p.id === id);
}

/** Env vars each adapter-ready project needs before it can be used. */
export function requiredEnvVars(): string[] {
  return [...new Set(TEN_PROJECTS.flatMap((p) => p.envVars))];
}
