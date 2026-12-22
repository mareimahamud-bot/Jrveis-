/**
 * Runtime adapters for the adapter-ready ten-project integrations.
 * Everything is disabled until its env vars are set; nothing here installs
 * or starts external services. Approval gates from ten-projects.ts are
 * enforced by callers/orchestrator before any gated action.
 */
import { env } from '../config/env.js';
import { getTenProject } from './ten-projects.js';

export interface AdapterResult {
  ok: boolean;
  status?: number;
  data?: unknown;
  error?: string;
}

type FetchFn = typeof fetch;

async function httpJson(
  url: string,
  init: RequestInit,
  fetchFn: FetchFn,
): Promise<AdapterResult> {
  try {
    const res = await fetchFn(url, {
      ...init,
      headers: { 'content-type': 'application/json', ...(init.headers ?? {}) },
    });
    const text = await res.text();
    let data: unknown = text;
    try { data = JSON.parse(text); } catch { /* keep text */ }
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function notConfigured(id: string): AdapterResult {
  const p = getTenProject(id);
  return {
    ok: false,
    error: `${p?.name ?? id} is not configured; set ${p?.envVars.join(', ')} to enable it.`,
  };
}

/** Operations: trigger an n8n workflow webhook. */
export async function triggerN8nWorkflow(
  webhookPath: string,
  payload: Record<string, unknown>,
  fetchFn: FetchFn = fetch,
): Promise<AdapterResult> {
  if (!env.N8N_WEBHOOK_BASE_URL) return notConfigured('n8n');
  const url = `${env.N8N_WEBHOOK_BASE_URL.replace(/\/$/, '')}/${webhookPath.replace(/^\//, '')}`;
  return httpJson(url, { method: 'POST', body: JSON.stringify(payload) }, fetchFn);
}

/** Secretary: send a message through the OpenClaw gateway. Approval-gated. */
export async function sendViaOpenClaw(
  channel: string,
  to: string,
  message: string,
  fetchFn: FetchFn = fetch,
): Promise<AdapterResult> {
  if (!env.OPENCLAW_GATEWAY_URL) return notConfigured('openclaw');
  return httpJson(
    `${env.OPENCLAW_GATEWAY_URL.replace(/\/$/, '')}/api/send`,
    {
      method: 'POST',
      headers: env.OPENCLAW_GATEWAY_TOKEN
        ? { authorization: `Bearer ${env.OPENCLAW_GATEWAY_TOKEN}` }
        : {},
      body: JSON.stringify({ channel, to, message }),
    },
    fetchFn,
  );
}

/** Memory: store/search in MemPalace when configured. */
export async function memPalaceStore(
  text: string,
  metadata: Record<string, unknown> = {},
  fetchFn: FetchFn = fetch,
): Promise<AdapterResult> {
  if (!env.MEMPALACE_URL) return notConfigured('mempalace');
  return httpJson(
    `${env.MEMPALACE_URL.replace(/\/$/, '')}/store`,
    {
      method: 'POST',
      headers: env.MEMPALACE_API_KEY ? { 'x-api-key': env.MEMPALACE_API_KEY } : {},
      body: JSON.stringify({ text, metadata }),
    },
    fetchFn,
  );
}

export async function memPalaceSearch(
  query: string,
  fetchFn: FetchFn = fetch,
): Promise<AdapterResult> {
  if (!env.MEMPALACE_URL) return notConfigured('mempalace');
  return httpJson(
    `${env.MEMPALACE_URL.replace(/\/$/, '')}/search`,
    {
      method: 'POST',
      headers: env.MEMPALACE_API_KEY ? { 'x-api-key': env.MEMPALACE_API_KEY } : {},
      body: JSON.stringify({ query }),
    },
    fetchFn,
  );
}

/**
 * Researcher: describe the Agent Reach CLI invocation for an agent/sandbox
 * to run. JRVEIS never shells out directly; execution stays in the sandbox
 * tool layer with its own approval rules.
 */
export function agentReachCommand(channel: string, action: string, args: string[] = []): string[] {
  const bin = env.AGENT_REACH_BIN || 'agent-reach';
  return [bin, channel, action, ...args];
}

/** Which adapter-ready projects are currently enabled via env. */
export function tenProjectStatus(): Record<string, boolean> {
  return {
    'agent-reach': Boolean(env.AGENT_REACH_BIN),
    n8n: Boolean(env.N8N_WEBHOOK_BASE_URL),
    openclaw: Boolean(env.OPENCLAW_GATEWAY_URL),
    mempalace: Boolean(env.MEMPALACE_URL),
  };
}
