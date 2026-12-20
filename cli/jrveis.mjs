#!/usr/bin/env node
// JRVEIS CLI — Claude Code-style terminal interface. Zero dependencies, Node >=20.
import readline from 'node:readline';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const CFG_DIR = path.join(os.homedir(), '.jrveis');
const CFG = path.join(CFG_DIR, 'config.json');
let cfg = { backend: process.env.JRVEIS_BACKEND_URL || 'http://127.0.0.1:3000', provider: 'openai', model: '', keys: {}, token: '' };
try { Object.assign(cfg, JSON.parse(fs.readFileSync(CFG, 'utf8'))); } catch {}
const save = () => { fs.mkdirSync(CFG_DIR, { recursive: true }); fs.writeFileSync(CFG, JSON.stringify(cfg, null, 2), { mode: 0o600 }); };
const mask = k => k ? k.slice(0, 3) + '…' + k.slice(-4) : '(none)';
const DEFAULT_MODELS = { openai: 'gpt-4o-mini', anthropic: 'claude-sonnet-4-5', gemini: 'gemini-3.5-flash-lite', openrouter: 'openai/gpt-4o-mini' };
async function api(p, opts = {}) {
  const r = await fetch(cfg.backend + p, { ...opts, headers: { 'content-type': 'application/json', ...(cfg.token ? { authorization: 'Bearer ' + cfg.token } : {}), ...(opts.headers || {}) } });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  if (!r.ok) throw new Error(typeof j === 'object' ? (j.message || j.error || r.status) : j);
  return j;
}
async function directChat(msg) {
  const key = cfg.keys[cfg.provider]; if (!key) throw new Error(`No ${cfg.provider} key. Use: /key ${cfg.provider} <key>  or /login`);
  const model = cfg.model || DEFAULT_MODELS[cfg.provider];
  if (cfg.provider === 'anthropic') {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model, max_tokens: 2048, messages: [{ role: 'user', content: msg }] }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status); return j.content?.map(c => c.text || '').join('');
  }
  if (cfg.provider === 'gemini') {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ parts: [{ text: msg }] }] }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status); return j.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('');
  }
  const base = cfg.provider === 'openrouter' ? 'https://openrouter.ai/api/v1' : 'https://api.openai.com/v1';
  const r = await fetch(base + '/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: JSON.stringify({ model, messages: [{ role: 'user', content: msg }] }) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status); return j.choices?.[0]?.message?.content;
}
const HELP = `Commands:
  /help                  show this help
  /status                backend + provider + key status
  /health                backend /health/ready
  /agents [search]       list innovation agents (INN-01..50)
  /login <email> <pass>  login to JRVEIS backend
  /logout                clear backend session
  /key <provider> <key>  save API key (openai|anthropic|gemini|openrouter), stored ~/.jrveis/config.json (0600)
  /key <provider> delete remove saved API key for that provider
  /provider <name>       switch provider
  /model [name]          show/set model
  /backend <url>         set backend URL
  /tasks                 list backend tasks (needs login)
  /clear                 clear screen
  /exit                  quit
Anything else is sent as a chat message (backend if logged in, else direct provider key).`;
async function handle(line) {
  const [cmd, ...rest] = line.trim().split(/\s+/); const arg = rest.join(' ');
  switch (cmd) {
    case '/help': return HELP;
    case '/clear': console.clear(); return '';
    case '/status': return `backend: ${cfg.backend}\nprovider: ${cfg.provider}  model: ${cfg.model || DEFAULT_MODELS[cfg.provider]}\nkey: ${mask(cfg.keys[cfg.provider])}\nsession: ${cfg.token ? 'logged in' : 'not logged in'}`;
    case '/health': return JSON.stringify(await api('/health/ready'), null, 2);
    case '/backend': cfg.backend = arg; save(); return 'backend = ' + arg;
    case '/provider': if (!DEFAULT_MODELS[arg]) throw new Error('provider must be openai|anthropic|gemini|openrouter'); cfg.provider = arg; cfg.model = ''; save(); return 'provider = ' + arg;
    case '/model': if (arg) { cfg.model = arg; save(); } return 'model = ' + (cfg.model || DEFAULT_MODELS[cfg.provider]);
    case '/key': { const [p, k] = rest; if (!DEFAULT_MODELS[p] || !k) throw new Error('usage: /key <provider> <key>  or  /key <provider> delete'); if (k === 'delete') { delete cfg.keys[p]; save(); return `${p} key deleted`; } cfg.keys[p] = k; cfg.provider = p; save(); return `${p} key saved (${mask(k)}), provider switched to ${p}`; }
    case '/login': { const [email, password] = rest; const j = await api('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }); cfg.token = j.token || j.accessToken || j.data?.token || ''; if (!cfg.token) throw new Error('login ok but no token in response'); save(); return 'logged in as ' + email; }
    case '/logout': cfg.token = ''; save(); return 'logged out';
    case '/tasks': return JSON.stringify(await api('/api/v1/tasks'), null, 2).slice(0, 4000);
    case '/agents': {
      const file = [path.join(process.cwd(), 'src/agents/innovation/innovation-agents.json'), path.join(path.dirname(new URL(import.meta.url).pathname), '../src/agents/innovation/innovation-agents.json')].find(f => fs.existsSync(f));
      if (!file) throw new Error('innovation-agents.json not found; run from repo root');
      const data = JSON.parse(fs.readFileSync(file, 'utf8')); const list = Array.isArray(data) ? data : data.agents || [];
      return list.filter(a => !arg || JSON.stringify(a).toLowerCase().includes(arg.toLowerCase())).map(a => `${a.id || a.code || ''}  ${a.name || a.title || ''}  [${a.team || ''}]`).join('\n') || 'no match';
    }
    default:
      if (cmd.startsWith('/')) throw new Error('unknown command, /help');
      if (cfg.token) { const j = await api('/api/v1/jarvis/chat', { method: 'POST', body: JSON.stringify({ message: line }) }); return j.reply || j.message || j.data?.reply || JSON.stringify(j, null, 2); }
      return directChat(line);
  }
}
if (process.argv.includes('--help') || process.argv.includes('-h')) { console.log('jrveis — JRVEIS terminal\n\n' + HELP); process.exit(0); }
console.log('JRVEIS  ·  terminal interface  ·  /help for commands  ·  /exit to quit');
console.log(`backend ${cfg.backend} · provider ${cfg.provider} · ${cfg.token ? 'logged in' : 'not logged in'}\n`);
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: '> ' });
rl.prompt();
let queue = Promise.resolve();
rl.on('line', line => { queue = queue.then(async () => {
  if (!line.trim()) return rl.prompt();
  if (['/exit', '/quit'].includes(line.trim())) return rl.close();
  try { const out = await handle(line); if (out) console.log(out); } catch (e) { console.log('✗ ' + e.message); }
  console.log(); rl.prompt();
}); });
rl.on('close', () => process.exit(0));
