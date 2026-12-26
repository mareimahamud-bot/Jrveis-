// Real execution of the five tools derived from the 500-tool research.
// Binaries live in a dedicated venv on jarves (scripts/deploy-jarves-tools.sh);
// every call is execFile (no shell), time-boxed, output-capped.
import { execFile } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path';
const VENV = process.env.JRVEIS_TOOLS_VENV || path.join(process.cwd(), '.tools-venv');
const bin = (name, envVar) => process.env[envVar] ||
  (fs.existsSync(path.join(VENV, 'bin', name)) ? path.join(VENV, 'bin', name) : name);
const py = () => bin('python', 'MOVIEPY_PYTHON');
function run(cmd, args, { timeout = 120000, cwd } = {}) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout, cwd, maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, PATH: `${path.join(VENV, 'bin')}:${process.env.PATH}` } },
      (err, stdout, stderr) => {
        const out = String(stdout || '').slice(0, 20000);
        if (err && !out) return reject(new Error(`${cmd} failed: ${String(stderr || err.message).slice(0, 1000)}`));
        resolve({ exitCode: err?.code ?? 0, stdout: out, stderr: String(stderr || '').slice(0, 2000) });
      });
  });
}
async function version(name, envVar, args) {
  try { const r = await run(bin(name, envVar), args, { timeout: 20000 });
    return { installed: true, version: (r.stdout || r.stderr).split('\n')[0].trim() }; }
  catch (e) { return { installed: false, error: String(e.message).slice(0, 200) }; }
}
export default { tools: {
  status: async () => ({
    litellm: await version('litellm', 'LITELLM_BIN', ['--version']),
    aider: await version('aider', 'AIDER_BIN', ['--version']),
    duckdb: await version('duckdb', 'DUCKDB_BIN', ['--version']),
    trivy: await version('trivy', 'TRIVY_BIN', ['--version']),
    moviepy: await (async () => { try {
      const r = await run(py(), ['-c', 'import moviepy; print(moviepy.__version__)'], { timeout: 20000 });
      return { installed: true, version: r.stdout.trim() }; }
      catch (e) { return { installed: false, error: String(e.message).slice(0, 200) }; } })(),
  }),
  duckdb_query: async ({ sql }) => {
    if (!/^\s*(select|with|describe|show|pragma)\b/i.test(sql || '') || /;.*\S/.test(sql.trim()))
      throw new Error('only a single read-only SELECT/WITH/DESCRIBE query is allowed');
    const r = await run(bin('duckdb', 'DUCKDB_BIN'), ['-json', '-c', sql], { timeout: 60000 });
    try { return { rows: JSON.parse(r.stdout || '[]') }; } catch { return { output: r.stdout }; }
  },
  trivy_scan: async ({ target = '.' } = {}) => {
    const root = path.resolve(process.cwd());
    const abs = path.resolve(root, target);
    if (!abs.startsWith(root)) throw new Error('target must stay inside the JRVEIS workspace');
    const r = await run(bin('trivy', 'TRIVY_BIN'),
      ['fs', '--quiet', '--format', 'json', '--scanners', 'vuln,secret,misconfig', abs],
      { timeout: 300000 });
    try { const j = JSON.parse(r.stdout); return { target: abs,
      results: (j.Results || []).map(x => ({ target: x.Target,
        vulnerabilities: (x.Vulnerabilities || []).length, secrets: (x.Secrets || []).length })) }; }
    catch { return { target: abs, output: r.stdout.slice(0, 5000) }; }
  },
  moviepy_render: async ({ title = 'JRVEIS', seconds = 3, output = 'storage/tools500-clip.mp4' } = {}) => {
    const root = path.resolve(process.cwd());
    const abs = path.resolve(root, output);
    if (!abs.startsWith(root)) throw new Error('output must stay inside the JRVEIS workspace');
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    const secs = Math.min(30, Math.max(1, Number(seconds) || 3));
    const code = `from moviepy import ColorClip, TextClip, CompositeVideoClip
bg=ColorClip((1280,720),color=(7,28,27),duration=${secs})
try:
    txt=TextClip(text=${JSON.stringify(String(title).slice(0, 80))},font_size=64,color='white',duration=${secs}).with_position('center')
    clip=CompositeVideoClip([bg,txt])
except Exception:
    clip=bg
clip.write_videofile(${JSON.stringify(abs)},fps=24,codec='libx264',audio=False,logger=None)
print('ok')`;
    const r = await run(py(), ['-c', code], { timeout: 300000 });
    return { output: abs, bytes: fs.statSync(abs).size, log: r.stdout.trim() };
  },
  aider_explain: async ({ question, files = [] }) => {
    if (!question) throw new Error('question required');
    const root = path.resolve(process.cwd());
    const safe = files.map(f => path.resolve(root, f)).filter(f => f.startsWith(root));
    const r = await run(bin('aider', 'AIDER_BIN'),
      ['--yes-always', '--no-auto-commits', '--chat-mode', 'ask', '--message', String(question), ...safe],
      { timeout: 300000, cwd: root });
    return { answer: r.stdout.slice(-10000) };
  },
  litellm_models: async () => {
    const base = process.env.LITELLM_BASE_URL || 'http://127.0.0.1:4000';
    const r = await fetch(`${base}/v1/models`, { headers: process.env.LITELLM_API_KEY
      ? { authorization: `Bearer ${process.env.LITELLM_API_KEY}` } : {} });
    if (!r.ok) throw new Error(`LiteLLM proxy not reachable/authorized: HTTP ${r.status}`);
    return await r.json();
  },
}};
