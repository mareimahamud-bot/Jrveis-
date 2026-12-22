# Ten-Project Company Integrations

Owner-approved 2026-12-22 ("ادمج العشرة كلهم في JRVEIS").
Source: https://youtu.be/ZzATlqDJ4OE and https://7lol.online/office
All repositories verified against the GitHub API on 2026-12-22.

## Principle

No upstream code is vendored into JRVEIS. Each project is integrated the
way it is actually built:

- **Skill packs** (designer, art director, marketing, accountant, HR) are
  referenced by URL and loaded by coding/marketing/finance agents from
  their own repos. Nothing is copied, so no license notices are owed here;
  if a skill file is ever copied in, keep its license header.
- **Heavy services** (n8n, OpenClaw, MemPalace) run as separate processes
  and JRVEIS talks to them through env-configured HTTP adapters in
  `src/integrations/ten-project-adapters.ts`. They are disabled until
  their env vars are set. Nothing is installed on the VPS by this change.
- **Agent Reach** is a Python CLI; JRVEIS only builds its command line
  (`agentReachCommand`) for the sandbox tool layer to execute read-only.
- **Agent Floor + Three.js** is a UI pattern to adapt in `web/`, not an
  app to embed wholesale.

Catalog in code: `src/integrations/ten-projects.ts` (roles, repos,
licenses, adapters, env vars, approval gates, handoffs), registered in
`src/integrations/integration-registry.ts`. Tests:
`tests/integrations-ten.test.ts`.

## The ten

| # | Role | Project | License | Kind | Enable with |
|---|------|---------|---------|------|-------------|
| 1 | Researcher الباحث | [Panniantong/Agent-Reach](https://github.com/Panniantong/Agent-Reach) | MIT | CLI tool | `AGENT_REACH_BIN` |
| 2 | Designer المصمم | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | MIT | Skill pack | — |
| 3 | Art Director المدير الفني | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | Apache-2.0 | Skill pack | — |
| 4 | Marketing التسويق | [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) | MIT | Skill pack | — |
| 5 | Operations التشغيل | [n8n-io/n8n](https://github.com/n8n-io/n8n) + [czlonkowski/n8n-mcp](https://github.com/czlonkowski/n8n-mcp) | Sustainable Use (fair-code) / MIT | External service + MCP | `N8N_WEBHOOK_BASE_URL`, `N8N_API_KEY` |
| 6 | Accountant المحاسب | [anthropics/skills](https://github.com/anthropics/skills) | Apache-2.0 per skill (no root license) | Skill pack | — |
| 7 | Secretary السكرتير | [openclaw/openclaw](https://github.com/openclaw/openclaw) | MIT | External service | `OPENCLAW_GATEWAY_URL`, `OPENCLAW_GATEWAY_TOKEN` |
| 8 | Memory الذاكرة | [MemPalace/mempalace](https://github.com/MemPalace/mempalace) | MIT | External service | `MEMPALACE_URL`, `MEMPALACE_API_KEY` |
| 9 | HR الموارد البشرية | [msitarzewski/agency-agents](https://github.com/msitarzewski/agency-agents) | MIT | Skill/persona pack | — |
| 10 | Office المكتب | [develop212/agent-floor](https://github.com/develop212/agent-floor) + [mrdoob/three.js](https://github.com/mrdoob/three.js) | MIT / MIT | UI reference | — |

## License notes

- n8n is **fair-code** (Sustainable Use License): run it for your own
  business; do not resell it or host it as a paid service for others.
- anthropics/skills has **no root license**; its README states the skills
  are Apache-2.0. Verify the specific skill folder before copying.
- Agent Reach is MIT, but the platforms it reads keep their own ToS.

## Handoffs (who gives work to whom)

- Researcher → Designer + Marketing (market sheet; owner reviews first)
- Designer → Art Director (any new visual before a client sees it)
- Marketing → Accountant (any price/discount: still profitable?)
- Operations → Accountant (orders/invoices reconcile?)
- HR → Owner (hiring sheet; nobody joins without "موافق")

## Approval gates

Silence means no. These stop for owner approval, recorded per project in
`ten-projects.ts`: publishing, ad spend, client outreach/messages,
issuing invoices, price changes, payments, deleting records/memories,
adding agents, using logged-in platform sessions, publishing the
interface publicly.

## Enabling the external services (owner decision, not done yet)

1. **MemPalace first** (per the office guide) so everything after it is
   remembered: run it, set `MEMPALACE_URL`.
2. **n8n**: `docker compose -f docker-compose.integrations.yml --profile ops up -d n8n`,
   then set `N8N_WEBHOOK_BASE_URL`. Agents manage workflows via n8n-mcp.
3. **OpenClaw**: needs a **separate WhatsApp number** (not the owner's,
   not the shop's) and a host that stays on; set `OPENCLAW_GATEWAY_URL`.
4. **Agent Reach**: install the CLI on the research host, set
   `AGENT_REACH_BIN`.

## What remains

- Actually installing/running MemPalace, n8n, OpenClaw, Agent Reach
  (host + cost + WhatsApp number decisions are the owner's).
- Loading the skill packs into the relevant JRVEIS agent prompts.
- Building the 3D office view in `web/` from the Agent Floor pattern.
- Wiring handoffs into the orchestrator as enforced workflow steps.
