import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
import { manifestSchema, DANGEROUS, PluginManifest, PluginModule, PluginRecord, PluginContext } from './types';

export class PluginRegistry {
  private records = new Map<string, PluginRecord>();
  private modules = new Map<string, PluginModule>();
  constructor(private root = process.env.PLUGINS_DIR || path.join(process.cwd(), 'plugins'),
              private env: NodeJS.ProcessEnv = process.env) {}
  private stateFile() { return path.join(this.root, 'state.json'); }
  private readState(): Record<string, boolean> {
    try { return JSON.parse(fs.readFileSync(this.stateFile(), 'utf8')); } catch { return {}; } }
  private writeState() { fs.mkdirSync(this.root, { recursive: true });
    const s: Record<string, boolean> = {};
    for (const r of this.records.values()) s[r.manifest.id] = r.enabled;
    fs.writeFileSync(this.stateFile(), JSON.stringify(s, null, 2)); }

  discover(): PluginRecord[] {
    this.records.clear(); const state = this.readState();
    if (!fs.existsSync(this.root)) return [];
    for (const name of fs.readdirSync(this.root)) {
      if (name.startsWith('_') || name.startsWith('.')) continue;
      const dir = path.join(this.root, name);
      const mf = path.join(dir, 'plugin.json');
      if (!fs.existsSync(mf)) continue;
      try {
        const manifest = manifestSchema.parse(JSON.parse(fs.readFileSync(mf, 'utf8')));
        if (manifest.id !== name) throw new Error(`id ${manifest.id} != folder ${name}`);
        this.records.set(manifest.id, { manifest, dir,
          enabled: state[manifest.id] ?? false, loaded: false,
          missingEnv: manifest.env.filter((k) => !this.env[k]) });
      } catch (e: any) {
        this.records.set(name, { manifest: { id: name, name, version: '0.0.0', description: '', author: '', entry: 'index.mjs', permissions: [], env: [], tools: [], hooks: [], category:'Personal Assistant', icon:'', developer:'', authType:'none' as const, featured:false, keywords:[] },
          dir, enabled: false, loaded: false, error: String(e.message || e), missingEnv: [] });
      }
    }
    return this.list();
  }
  list(): PluginRecord[] { return [...this.records.values()]; }
  get(id: string) { return this.records.get(id); }
  private ctx(id: string): PluginContext { return { pluginId: id, env: this.env,
    log: (m) => console.log(`[plugin:${id}] ${m}`) }; }

  async enable(id: string): Promise<PluginRecord> {
    const r = this.records.get(id); if (!r) throw new Error(`plugin not found: ${id}`);
    if (r.error) throw new Error(`invalid plugin: ${r.error}`);
    if (!this.modules.has(id)) {
      const entry = path.join(r.dir, r.manifest.entry);
      if (!entry.startsWith(r.dir)) throw new Error('entry escapes plugin dir');
      const mod = await import(pathToFileURL(entry).href);
      this.modules.set(id, (mod.default ?? mod) as PluginModule);
    }
    await this.modules.get(id)!.activate?.(this.ctx(id));
    r.enabled = true; r.loaded = true; this.writeState(); return r;
  }
  async disable(id: string): Promise<PluginRecord> {
    const r = this.records.get(id); if (!r) throw new Error(`plugin not found: ${id}`);
    await this.modules.get(id)?.deactivate?.();
    r.enabled = false; this.writeState(); return r;
  }
  async invoke(pluginId: string, toolId: string, args: any = {},
               opts: { approved?: boolean } = {}): Promise<any> {
    const r = this.records.get(pluginId);
    if (!r || !r.enabled) throw new Error(`plugin not enabled: ${pluginId}`);
    const tool = r.manifest.tools.find((t) => t.id === toolId);
    if (!tool) throw new Error(`tool not declared in manifest: ${toolId}`);
    const dangerous = r.manifest.permissions.some((p) => DANGEROUS.includes(p));
    if ((tool.approval || dangerous && tool.approval) && !opts.approved)
      throw new Error(`approval required for ${pluginId}.${toolId}`);
    if (tool.approval && !opts.approved) throw new Error('approval required');
    const fn = this.modules.get(pluginId)?.tools?.[toolId];
    if (!fn) throw new Error(`tool not implemented: ${toolId}`);
    return fn(args, this.ctx(pluginId));
  }
  async emitHook(hook: string, payload: any): Promise<any[]> {
    const out: any[] = [];
    for (const r of this.records.values()) {
      if (!r.enabled || !r.manifest.hooks.includes(hook)) continue;
      const fn = this.modules.get(r.manifest.id)?.hooks?.[hook];
      if (fn) out.push(await fn(payload, this.ctx(r.manifest.id)));
    }
    return out;
  }
}
export const pluginRegistry = new PluginRegistry();
