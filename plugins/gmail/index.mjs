const tok=c=>{const t=c.env.GMAIL_ACCESS_TOKEN;if(!t)throw new Error('GMAIL_ACCESS_TOKEN not configured — connect account in Plugin Store');return t};
const call=async(c,path,opt={})=>{const r=await fetch('https://gmail.googleapis.com/gmail/v1/users/me'+path,{...opt,headers:{authorization:'Bearer '+tok(c),'content-type':'application/json',...(opt.headers||{})}});
const b=await r.json().catch(()=>({}));if(!r.ok)throw new Error('https://gmail.googleapis.com/gmail/v1/users/me '+r.status+': '+JSON.stringify(b).slice(0,300));return b};
export default{tools:{
 search:({q='',max=10},c)=>call(c,`/messages?maxResults=${Math.min(max,50)}&q=${encodeURIComponent(q)}`),
 read:({id},c)=>call(c,`/messages/${encodeURIComponent(id)}?format=full`),
 draft:({raw},c)=>call(c,'/drafts',{method:'POST',body:JSON.stringify({message:{raw}})}),
 send:({raw},c)=>call(c,'/messages/send',{method:'POST',body:JSON.stringify({raw})})}};
