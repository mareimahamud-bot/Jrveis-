const tok=c=>{const t=c.env.SLACK_TOKEN;if(!t)throw new Error('SLACK_TOKEN not configured — connect account in Plugin Store');return t};
const call=async(c,path,opt={})=>{const r=await fetch('https://slack.com/api'+path,{...opt,headers:{authorization:'Bearer '+tok(c),'content-type':'application/json',...(opt.headers||{})}});
const b=await r.json().catch(()=>({}));if(!r.ok)throw new Error('https://slack.com/api '+r.status+': '+JSON.stringify(b).slice(0,300));return b};
export default{tools:{
 channels:(_a,c)=>call(c,'/conversations.list'),
 send:({channel,text},c)=>call(c,'/chat.postMessage',{method:'POST',body:JSON.stringify({channel,text})})}};
