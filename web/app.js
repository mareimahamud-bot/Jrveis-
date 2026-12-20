// JRVEIS terminal web interface (Claude Code style). Command interface only.
const term=document.getElementById('term'),input=document.getElementById('input');
const store={get(k,d){try{return JSON.parse(localStorage.getItem('jrveis.'+k))??d}catch{return d}},set(k,v){localStorage.setItem('jrveis.'+k,JSON.stringify(v))}};
let provider=store.get('provider','openai'),keys=store.get('keys',{}),token=store.get('token',''),model=store.get('model','');
const MODELS={openai:'gpt-4o-mini',anthropic:'claude-sonnet-4-5',gemini:'gemini-3.5-flash-lite',openrouter:'openai/gpt-4o-mini'};
const print=(t,c='')=>{const d=document.createElement('div');if(c)d.className=c;d.textContent=t;term.appendChild(d);term.scrollTop=term.scrollHeight};
const mask=k=>k?k.slice(0,3)+'…'+k.slice(-4):'(none)';
async function api(p,opts={}){const r=await fetch('/api/proxy'+p,{...opts,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})}});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||j.error||r.status);return j}
async function direct(msg){const key=keys[provider];if(!key)throw new Error(`No ${provider} key. /key ${provider} <key> or /login <email> <password>`);
 const m=model||MODELS[provider];
 if(provider==='anthropic'){const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:m,max_tokens:2048,messages:[{role:'user',content:msg}]})});const j=await r.json();if(!r.ok)throw new Error(j.error?.message||r.status);return j.content.map(c=>c.text||'').join('')}
 if(provider==='gemini'){const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`,{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{parts:[{text:msg}]}]})});const j=await r.json();if(!r.ok)throw new Error(j.error?.message||r.status);return j.candidates[0].content.parts.map(p=>p.text||'').join('')}
 const base=provider==='openrouter'?'https://openrouter.ai/api/v1':'https://api.openai.com/v1';
 const r=await fetch(base+'/chat/completions',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+key},body:JSON.stringify({model:m,messages:[{role:'user',content:msg}]})});const j=await r.json();if(!r.ok)throw new Error(j.error?.message||r.status);return j.choices[0].message.content}
const HELP=`/help  /status  /health  /agents [search]  /login <email> <password>  /logout
/key <provider> <key>  /key <provider> delete  /provider <name>  /model [name]  /tasks  /clear
Anything else is a chat message (backend if logged in, else your provider key).`;
async function handle(line){const[cmd,...rest]=line.split(/\s+/),arg=rest.join(' ');
 switch(cmd){
  case '/help':return HELP;
  case '/clear':term.innerHTML='';return '';
  case '/status':return `provider: ${provider}  model: ${model||MODELS[provider]}\nkey: ${mask(keys[provider])}\nsession: ${token?'logged in':'not logged in'}`;
  case '/health':return JSON.stringify(await api('/health/ready'),null,2);
  case '/provider':if(!MODELS[arg])throw new Error('openai|anthropic|gemini|openrouter');provider=arg;model='';store.set('provider',provider);store.set('model','');return 'provider = '+arg;
  case '/model':if(arg){model=arg;store.set('model',model)}return 'model = '+(model||MODELS[provider]);
  case '/key':{const[p,k]=rest;if(!MODELS[p]||!k)throw new Error('usage: /key <provider> <key> or /key <provider> delete');if(k==='delete'){delete keys[p];store.set('keys',keys);return `${p} key deleted`}keys[p]=k;provider=p;store.set('keys',keys);store.set('provider',p);return `${p} key saved (${mask(k)}), provider = ${p}`}
  case '/login':{const[email,password]=rest;const j=await api('/api/v1/auth/login',{method:'POST',body:JSON.stringify({email,password})});token=j.token||j.accessToken||j.data?.token||'';if(!token)throw new Error('no token in response');store.set('token',token);return 'logged in as '+email}
  case '/logout':token='';store.set('token','');return 'logged out';
  case '/tasks':return JSON.stringify(await api('/api/v1/tasks'),null,2).slice(0,4000);
  case '/agents':{const list=await(await fetch('agents.json')).json();const a=Array.isArray(list)?list:list.agents||[];return a.filter(x=>!arg||JSON.stringify(x).toLowerCase().includes(arg.toLowerCase())).map(x=>`${x.id||x.code||''}  ${x.name||x.title||''}  [${x.team||''}]`).join('\n')||'no match'}
  default:if(cmd.startsWith('/'))throw new Error('unknown command, /help');
   if(token){const j=await api('/api/v1/jarvis/chat',{method:'POST',body:JSON.stringify({message:line})});return j.reply||j.message||j.data?.reply||JSON.stringify(j,null,2)}
   return direct(line)}}
print('JRVEIS · terminal interface · /help for commands','dim');
print(`provider ${provider} · ${token?'logged in':'not logged in'} · key ${mask(keys[provider])}`,'dim');print('');
document.getElementById('line').addEventListener('submit',async e=>{e.preventDefault();const line=input.value.trim();if(!line)return;input.value='';print('> '+line,'user');
 try{const out=await handle(line);if(out)print(out)}catch(err){print('✗ '+err.message,'err')}print('');input.focus()});
document.body.addEventListener('click',()=>input.focus());
