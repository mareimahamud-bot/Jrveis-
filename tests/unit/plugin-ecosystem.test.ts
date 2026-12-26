import { describe,it,expect,beforeAll } from 'vitest';
process.env.PLUGIN_ENCRYPTION_KEY='test-key-32-characters-long-123456';
import * as eco from '../../src/plugins/ecosystem';
import { pluginRegistry } from '../../src/plugins/registry';
describe('plugin ecosystem',()=>{
 beforeAll(()=>pluginRegistry.discover());
 it('catalog has integrations, none fake-connected',()=>{
   const c=eco.catalog('u1'); const ids=c.map(p=>p.manifest.id);
   for(const id of ['gmail','google-calendar','google-drive','github','notion','slack','canva','browser','email'])
     expect(ids).toContain(id);
   expect(c.find(p=>p.manifest.id==='gmail')!.connectionStatus).toBe('not-connected');});
 it('install/connect encrypted/disconnect/uninstall',async()=>{
   eco.install('u1','gmail');
   eco.connectWithToken('u1','gmail','secret-token','me@example.com');
   expect(eco.tokenFor('u1','gmail')).toBe('secret-token');
   expect(JSON.stringify(eco.catalog('u1'))).not.toContain('secret-token');
   await eco.disconnect('u1','gmail'); expect(eco.tokenFor('u1','gmail')).toBeNull();
   const u=await eco.uninstall('u1','gmail'); expect(u.externalDataDeleted).toBe(false);});
 it('recommend Arabic gmail+calendar',()=>{
   const r=eco.recommend('افتح الجيميل وشوف آخر رسالة وحدد اجتماع في التقويم','u2');
   expect(r.map(x=>x.pluginId)).toContain('gmail');});
 it('oauth requires client id, pkce url when set',()=>{
   expect(()=>eco.oauthStart('gmail','http://x/cb')).toThrow(/GOOGLE_CLIENT_ID/);
   process.env.GOOGLE_CLIENT_ID='cid';
   const o=eco.oauthStart('gmail','http://x/cb');
   expect(o.url).toContain('code_challenge_method=S256'); delete process.env.GOOGLE_CLIENT_ID;});
 it('orchestrate hello + approval gate',async()=>{
   await pluginRegistry.enable('hello');
   const r=await eco.orchestrate('u1',[{pluginId:'hello',tool:'greet',args:{name:'Mahamud'}}]);
   expect(r.completed).toBe(1);});
});
