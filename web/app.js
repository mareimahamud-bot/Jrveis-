'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const store={get(k,d){try{return JSON.parse(localStorage.getItem('gerviz:'+k))??d}catch{return d}},set(k,v){localStorage.setItem('gerviz:'+k,JSON.stringify(v))},del(k){localStorage.removeItem('gerviz:'+k)}};
let orbMode='idle';
/* Orb */
(()=>{const c=$('#orb'),x=c.getContext('2d');let t=0;
function frame(){t+=.016;const cx=180,cy=180,pulse=orbMode==='thinking'?Math.sin(t*6)*8:Math.sin(t*2)*4,r=86+pulse;
x.clearRect(0,0,360,360);const g=x.createRadialGradient(cx-30,cy-40,10,cx,cy,r+40);
g.addColorStop(0,'#FFE9C4');g.addColorStop(.35,'#FFD18A');g.addColorStop(.65,'#F4AD55');g.addColorStop(1,'#8a4a1d');
x.beginPath();x.arc(cx,cy,r,0,7);x.fillStyle=g;x.shadowColor='#F4AD55';x.shadowBlur=orbMode==='offline'?8:46;x.fill();x.shadowBlur=0;
for(let i=0;i<42;i++){const a=t*(orbMode==='thinking'?.9:.35)+i*2.399,rr=r+18+Math.sin(t*2+i)*7;
x.beginPath();x.arc(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr*.42,2.2,0,7);x.fillStyle='#FFD18A';x.fill();}
requestAnimationFrame(frame);}frame();})();
function setOrb(mode,label){orbMode=mode;$('#orbState').textContent=label;}
/* Nav */
function show(v){$$('.view').forEach(e=>e.classList.toggle('active',e.id==='view-'+v));$$('nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===v));}
$$('nav button').forEach(b=>b.onclick=()=>show(b.dataset.view));
$$('[data-goto]').forEach(b=>b.onclick=()=>show(b.dataset.goto));
/* Backend config: explicit URL in settings, else same-origin /api proxy (Vercel env JRVEIS_BACKEND_URL) */
function backendBase(){const u=store.get('backendUrl','').trim().replace(/\/$/,'');return u||'/api/proxy';}
function authHeaders(){const t=store.get('accessToken','');return t?{Authorization:'Bearer '+t}:{}}
async function api(path,opts={}){const r=await fetch(backendBase()+path,{...opts,headers:{'Content-Type':'application/json',...authHeaders(),...(opts.headers||{})}});
const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.message||data.error||('HTTP '+r.status));return data;}
async function health(){try{const h=await api('/health');let ready=null;try{ready=await api('/health/ready')}catch(e){}
$('#conn').textContent='متصل بالخلفية'+(ready?' — جاهز':'');$('#conn').className='conn online';setOrb('idle','الكرة في وضع الاستعداد — الخلفية متصلة');
return{ok:true,h,ready};}catch(e){$('#conn').textContent='غير متصل بالخلفية';$('#conn').className='conn offline';setOrb('offline','لا اتصال بالخلفية بعد');return{ok:false,error:e.message};}}
$('#backendUrl').value=store.get('backendUrl','');
$('#backendUrl').onchange=e=>{store.set('backendUrl',e.target.value.trim());health();};
$('#healthBtn').onclick=async()=>{$('#healthOut').textContent='جارٍ الفحص…';const r=await health();
$('#healthOut').textContent=r.ok?('سليم: '+JSON.stringify(r.ready||r.h)):('غير متاح: '+r.error+' — تأكد أن الخلفية تعمل ولها رابط HTTPS عام وأن CORS يسمح بهذا النطاق.');};
$('#loginBtn').onclick=async()=>{try{const d=await api('/api/v1/auth/login',{method:'POST',body:JSON.stringify({email:$('#loginEmail').value,password:$('#loginPass').value})});
store.set('accessToken',d.accessToken||d.tokens?.accessToken||'');$('#loginPass').value='';$('#loginOut').textContent='تم تسجيل الدخول.';health();}
catch(e){$('#loginOut').textContent='فشل الدخول: '+e.message;}};
$('#logoutBtn').onclick=()=>{store.del('accessToken');$('#loginOut').textContent='تم تسجيل الخروج من هذا المتصفح.';};
/* API keys from UI */
const PROVIDERS=[['openai','OpenAI'],['anthropic','Anthropic'],['gemini','Gemini'],['openrouter','OpenRouter']];
$('#keyRows').innerHTML=PROVIDERS.map(([id,name])=>`<div class="keyrow"><span>${name}</span>
<input type="password" id="key-${id}" placeholder="${store.get('key:'+id,'')?'محفوظ ••••':'الصق المفتاح'}">
<button data-save="${id}">حفظ</button><button data-del="${id}">حذف</button></div>`).join('');
$$('[data-save]').forEach(b=>b.onclick=()=>{const v=$('#key-'+b.dataset.save).value.trim();if(v){store.set('key:'+b.dataset.save,v);$('#key-'+b.dataset.save).value='';$('#key-'+b.dataset.save).placeholder='محفوظ ••••';}});
$$('[data-del]').forEach(b=>b.onclick=()=>{store.del('key:'+b.dataset.del);$('#key-'+b.dataset.del).placeholder='الصق المفتاح';});
$('#providerSel').value=store.get('provider','openai');$('#providerSel').onchange=e=>store.set('provider',e.target.value);
$('#modelName').value=store.get('model','');$('#modelName').onchange=e=>store.set('model',e.target.value.trim());
const DEFAULT_MODELS={openai:'gpt-4o-mini',anthropic:'claude-3-5-sonnet-latest',gemini:'gemini-2.5-flash',openrouter:'openai/gpt-4o-mini'};
async function directChat(message){const p=store.get('provider','openai'),key=store.get('key:'+p,''),model=store.get('model','')||DEFAULT_MODELS[p];
if(!key)throw new Error('لا خلفية مربوطة ولا مفتاح API محفوظ. أضف مفتاحًا من الإعدادات أو اربط الخلفية.');
if(p==='gemini'){const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:message}]}]})});
const d=await r.json();if(!r.ok)throw new Error(d.error?.message||'Gemini error');return d.candidates?.[0]?.content?.parts?.map(x=>x.text).join('')||'';}
if(p==='anthropic'){const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',
headers:{'Content-Type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
body:JSON.stringify({model,max_tokens:1024,messages:[{role:'user',content:message}]})});
const d=await r.json();if(!r.ok)throw new Error(d.error?.message||'Anthropic error');return d.content?.map(x=>x.text||'').join('')||'';}
const base=p==='openrouter'?'https://openrouter.ai/api/v1':'https://api.openai.com/v1';
const r=await fetch(base+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
body:JSON.stringify({model,messages:[{role:'system',content:'You are GERVIZ, the JRVEIS assistant.'},{role:'user',content:message}]})});
const d=await r.json();if(!r.ok)throw new Error(d.error?.message||'Provider error');return d.choices?.[0]?.message?.content||'';}
/* Chat */
function addMsg(text,who){const d=document.createElement('div');d.className='msg '+who;d.textContent=text;$('#messages').appendChild(d);d.scrollIntoView();}
async function send(){const input=$('#chatInput'),message=input.value.trim();if(!message)return;input.value='';addMsg(message,'user');setOrb('thinking','GERVIZ يفكر…');
try{let reply,mode;
if(store.get('accessToken','')){const d=await api('/api/v1/jarvis/chat',{method:'POST',body:JSON.stringify({message})});
reply=d.reply||d.message||d.response||JSON.stringify(d);mode='عبر خلفية JRVEIS';}
else{reply=await directChat(message);mode='مباشرة بمفتاحك من الواجهة';}
addMsg(reply,'ai');$('#chatMode').textContent=mode;setOrb('idle','الكرة في وضع الاستعداد');}
catch(e){addMsg('تعذر الرد: '+e.message,'ai');setOrb('offline','حدث خطأ في الاتصال');}}
$('#sendBtn').onclick=send;$('#chatInput').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}});
/* Agents */
let agents=[];
fetch('agents.json').then(r=>r.json()).then(d=>{agents=d.agents;renderAgents();}).catch(()=>{$('#agentGrid').textContent='تعذر تحميل قائمة الوكلاء.';});
function renderAgents(){const q=$('#agentSearch').value.toLowerCase(),team=$('#teamFilter').value;
$('#agentGrid').innerHTML=agents.filter(a=>(!team||a.team===team)&&(!q||(a.name+' '+a.title+' '+a.expertise).toLowerCase().includes(q)))
.map(a=>`<article class="agent"><b>INN-${a.id} · ${a.name}</b><small>الفريق ${a.team} — ${a.title}</small><p>${a.expertise}</p></article>`).join('')||'<p class="note">لا نتائج.</p>';}
$('#agentSearch').oninput=renderAgents;$('#teamFilter').onchange=renderAgents;
/* Tasks */
function renderTasks(){const tasks=store.get('tasks',[]);
$('#taskList').innerHTML=tasks.map((t,i)=>`<div class="task"><div><b>${t.title}</b><br><small>${t.description} · ${t.priority} · ${t.synced?'على الخلفية':'محلي فقط'}</small></div>
<button data-done="${i}">حذف</button></div>`).join('')||'<p class="note">لا مهام بعد.</p>';
$$('[data-done]').forEach(b=>b.onclick=()=>{const t=store.get('tasks',[]);t.splice(+b.dataset.done,1);store.set('tasks',t);renderTasks();});}
$('#taskForm').onsubmit=async e=>{e.preventDefault();const task={title:$('#taskTitle').value,description:$('#taskDesc').value,priority:$('#taskPriority').value,synced:false};
if(store.get('accessToken','')){try{await api('/api/v1/tasks',{method:'POST',body:JSON.stringify(task)});task.synced=true;}catch(err){alert('حُفظت محليًا؛ فشل إرسالها للخلفية: '+err.message);}}
const tasks=store.get('tasks',[]);tasks.unshift(task);store.set('tasks',tasks);e.target.reset();renderTasks();};
renderTasks();health();
