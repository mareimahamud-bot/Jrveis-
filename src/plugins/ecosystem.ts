
import crypto from 'crypto'; import fs from 'fs'; import path from 'path';
import { pluginRegistry } from './registry';
/** Plugin Ecosystem: store catalog, install/connect lifecycle, encrypted
 * credential store (AES-256-GCM), OAuth PKCE, recommendations, orchestration,
 * execution logs, health. State file plugins/ecosystem.json (0600); tokens
 * never stored plaintext, never returned to clients/model. */
export interface Conn { pluginId:string; userId:string; status:'connected'|'disconnected'|'error';
  account?:string; scopes:string[]; enc?:string; connectedAt?:string; lastError?:string }
interface State { installed:Record<string,string[]>; connections:Conn[];
  logs:any[]; reviews:any[]; disabled:string[] }
const file=()=>path.join(process.env.PLUGINS_DIR||path.join(process.cwd(),'plugins'),'ecosystem.json');
let state:State={installed:{},connections:[],logs:[],reviews:[],disabled:[]};
try{state={...state,...JSON.parse(fs.readFileSync(file(),'utf8'))}}catch{}
const save=()=>{fs.mkdirSync(path.dirname(file()),{recursive:true});
  fs.writeFileSync(file(),JSON.stringify(state,null,2),{mode:0o600})};
const key=()=>{const s=process.env.PLUGIN_ENCRYPTION_KEY;
  if(!s) throw new Error('PLUGIN_ENCRYPTION_KEY not configured (32+ chars)');
  return crypto.createHash('sha256').update(s).digest()};
export const encrypt=(plain:string)=>{const iv=crypto.randomBytes(12);
  const c=crypto.createCipheriv('aes-256-gcm',key(),iv);
  const enc=Buffer.concat([c.update(plain,'utf8'),c.final()]);
  return [iv,c.getAuthTag(),enc].map(b=>b.toString('base64')).join('.')};
export const decrypt=(v:string)=>{const [iv,tag,enc]=v.split('.').map(s=>Buffer.from(s,'base64'));
  if(!iv||!tag||!enc)throw new Error('invalid encrypted value');
  const d=crypto.createDecipheriv('aes-256-gcm',key(),iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(enc),d.final()]).toString('utf8')};
export const CATEGORIES=['Communication','Productivity','Development','Cloud Storage','Research',
 'Documents','Design','Business','Automation','AI Tools','Personal Assistant'];
export function catalog(userId='default',q='',category=''){
  pluginRegistry.discover();
  return pluginRegistry.list().filter(p=>(!category||p.manifest.category===category)&&
   (!q||JSON.stringify(p.manifest).toLowerCase().includes(q.toLowerCase())))
   .map(p=>{const conn=state.connections.find(c=>c.pluginId===p.manifest.id&&c.userId===userId);
    return {...p,installed:(state.installed[userId]||[]).includes(p.manifest.id),
     connectionStatus:conn?.status||'not-connected',account:conn?.account||null,
     setupRequired:p.manifest.authType!=='none'&&!conn,
     capabilities:p.manifest.tools.map(t=>t.id)}})}
export function install(userId:string,id:string){if(!pluginRegistry.get(id))throw new Error('plugin not found');
  state.installed[userId]=[...new Set([...(state.installed[userId]||[]),id])];save();
  return catalog(userId).find(p=>p.manifest.id===id)}
export async function uninstall(userId:string,id:string){
  state.installed[userId]=(state.installed[userId]||[]).filter(x=>x!==id);
  await disconnect(userId,id); await pluginRegistry.disable(id).catch(()=>{}); save();
  return {uninstalled:id,externalDataDeleted:false}}
export function connectWithToken(userId:string,id:string,token:string,account=''){
  const p=pluginRegistry.get(id); if(!p)throw new Error('plugin not found');
  if(!token)throw new Error('token required');
  state.connections=state.connections.filter(c=>!(c.pluginId===id&&c.userId===userId));
  state.connections.push({pluginId:id,userId,status:'connected',account,
    scopes:p.manifest.oauth?.scopes||[],enc:encrypt(token),connectedAt:new Date().toISOString()});
  install(userId,id); save(); return {pluginId:id,status:'connected',account}}
export async function disconnect(userId:string,id:string){
  const c=state.connections.find(c=>c.pluginId===id&&c.userId===userId);
  if(c){c.status='disconnected';delete c.enc} save(); return {pluginId:id,status:'disconnected'}}
export function tokenFor(userId:string,id:string){const c=state.connections
  .find(c=>c.pluginId===id&&c.userId===userId&&c.status==='connected');
  return c?.enc?decrypt(c.enc):null}
/** OAuth 2.0 + PKCE authorization URL; state+verifier returned to caller to
 * persist in session, exchange verifies state. */
export function oauthStart(id:string,redirectUri:string){
  const p=pluginRegistry.get(id); const o=p?.manifest.oauth;
  if(!o)throw new Error('plugin has no OAuth config');
  const clientId=process.env[o.clientIdEnv];
  if(!clientId)throw new Error(`${o.clientIdEnv} not configured`);
  const verifier=crypto.randomBytes(32).toString('base64url');
  const challenge=crypto.createHash('sha256').update(verifier).digest('base64url');
  const st=crypto.randomBytes(16).toString('hex');
  const url=`${o.authUrl}?`+new URLSearchParams({client_id:clientId,redirect_uri:redirectUri,
    response_type:'code',scope:o.scopes.join(' '),state:st,code_challenge:challenge,
    code_challenge_method:'S256',access_type:'offline',prompt:'consent'});
  return {url,state:st,verifier}}
export async function oauthExchange(userId:string,id:string,code:string,redirectUri:string,
  verifier:string,expectedState:string,gotState:string){
  if(expectedState!==gotState)throw new Error('OAuth state mismatch');
  const o=pluginRegistry.get(id)?.manifest.oauth; if(!o)throw new Error('no OAuth config');
  const r=await fetch(o.tokenUrl,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({code,redirect_uri:redirectUri,grant_type:'authorization_code',
      client_id:process.env[o.clientIdEnv]||'',client_secret:process.env[o.clientSecretEnv]||'',
      code_verifier:verifier})});
  const body:any=await r.json().catch(()=>({}));
  if(!r.ok||!body.access_token)throw new Error(`OAuth exchange failed ${r.status}`);
  return connectWithToken(userId,id,JSON.stringify(body),'oauth')}
/** Recommend plugins for a request (Arabic+English keywords). */
export function recommend(text:string,userId='default'){
  const t=text.toLowerCase(); pluginRegistry.discover();
  return pluginRegistry.list().map(p=>{const hits=[p.manifest.id,p.manifest.name,
      ...p.manifest.keywords].filter(k=>t.includes(k.toLowerCase()));
    const conn=state.connections.some(c=>c.pluginId===p.manifest.id&&c.userId===userId&&c.status==='connected');
    return {pluginId:p.manifest.id,name:p.manifest.name,category:p.manifest.category,
      why:hits.length?`matches: ${hits.join(', ')}`:'',score:hits.length,
      connected:conn,capabilities:p.manifest.tools.map(x=>x.id),
      action:conn?'use':'connect'}}).filter(r=>r.score>0).sort((a,b)=>b.score-a.score)}
/** Multi-plugin orchestration: sequential steps, approval gate, logs, partial results. */
export async function orchestrate(userId:string,steps:{pluginId:string,tool:string,args?:any,approved?:boolean}[]){
  const results:any[]=[];
  for(const s of steps){const started=Date.now();
    try{const out=await pluginRegistry.invoke(s.pluginId,s.tool,s.args||{},{approved:s.approved});
      results.push({step:s,status:'ok',output:out});
      state.logs.push({userId,...s,status:'ok',ms:Date.now()-started,at:new Date().toISOString()})}
    catch(e:any){results.push({step:s,status:'error',error:e.message});
      state.logs.push({userId,...s,status:'error',error:e.message,at:new Date().toISOString()});
      break}}
  save(); return {completed:results.filter(r=>r.status==='ok').length,total:steps.length,results}}
export const executionLogs=(limit=50)=>state.logs.slice(-limit).reverse();
export const health=()=>catalog().map(p=>({id:p.manifest.id,enabled:p.enabled,
  error:p.error||null,missingEnv:p.missingEnv,connection:p.connectionStatus}));
export function submitReview(manifest:any){state.reviews.push({manifest,status:'pending',at:new Date().toISOString()});save();
  return state.reviews[state.reviews.length-1]}
export const reviews=()=>state.reviews;
export function reviewDecision(i:number,approve:boolean){const r=state.reviews[i];
  if(!r)throw new Error('review not found'); r.status=approve?'approved':'rejected'; save(); return r}
