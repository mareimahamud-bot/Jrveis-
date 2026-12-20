import { env } from '../config/env';
export interface EngineHealth { status: string; service: string; timestamp: string }
export async function gervizEngineHealth(timeoutMs = 2000): Promise<{ok:boolean;latencyMs:number;error?:string}> {
  const start = Date.now();
  try {
    const r = await fetch(`${env.GERVIZ_ENGINE_URL}/health`, { signal: AbortSignal.timeout(timeoutMs) });
    return { ok: r.ok, latencyMs: Date.now()-start };
  } catch (e:any) { return { ok:false, latencyMs: Date.now()-start, error: e?.message ?? 'unreachable' }; }
}
export async function submitToGervizEngine(request: string, customerId = 'anonymous', timeoutMs = 120000) {
  const r = await fetch(`${env.GERVIZ_ENGINE_URL}/api/tasks`, { method:'POST', headers:{'content-type':'application/json'},
    body: JSON.stringify({ request, customer_id: customerId }), signal: AbortSignal.timeout(timeoutMs) });
  if (!r.ok) throw new Error(`gerviz-engine ${r.status}`);
  return r.json();
}
