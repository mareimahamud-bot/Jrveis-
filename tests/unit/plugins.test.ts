import { describe, it, expect } from 'vitest';
import path from 'path';
import { PluginRegistry } from '../../src/plugins/registry';
const root = path.join(process.cwd(), 'plugins');
describe('plugin system', () => {
  it('discovers hello/browser/email, skips _template', () => {
    const r = new PluginRegistry(root, {}); const ids = r.discover().map(p=>p.manifest.id);
    expect(ids).toContain('hello'); expect(ids).toContain('browser');
    expect(ids).toContain('email'); expect(ids).not.toContain('_template');
  });
  it('enable + invoke + hook + disable', async () => {
    const r = new PluginRegistry(root, {}); r.discover();
    await r.enable('hello');
    expect(await r.invoke('hello','greet',{name:'Mahamud'})).toEqual({message:'Hello Mahamud from JRVEIS plugin'});
    expect(await r.emitHook('onStart',{})).toContain('hello-ready');
    await r.disable('hello');
    await expect(r.invoke('hello','greet',{})).rejects.toThrow(/not enabled/);
  });
  it('browser fetch rejects non-http; email send needs approval+config', async () => {
    const r = new PluginRegistry(root, {}); r.discover();
    await r.enable('browser'); await r.enable('email');
    await expect(r.invoke('browser','fetch',{url:'file:///etc/passwd'})).rejects.toThrow(/http/);
    await expect(r.invoke('email','send',{to:'a@b.c',subject:'x',text:'y'})).rejects.toThrow(/approval/);
    await expect(r.invoke('email','send',{to:'a@b.c',subject:'x',text:'y'},{approved:true}))
      .rejects.toThrow(/RESEND_API_KEY/);
    expect((await r.invoke('email','status',{})).send).toBe('not-configured');
    await r.disable('browser'); await r.disable('email');
  });
});
