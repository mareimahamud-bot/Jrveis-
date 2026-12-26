const tok=c=>{const t=c.env.GOOGLE_CALENDAR_ACCESS_TOKEN;if(!t)throw new Error('GOOGLE_CALENDAR_ACCESS_TOKEN not configured — connect account in Plugin Store');return t};
const call=async(c,path,opt={})=>{const r=await fetch('https://www.googleapis.com/calendar/v3/calendars/primary'+path,{...opt,headers:{authorization:'Bearer '+tok(c),'content-type':'application/json',...(opt.headers||{})}});
const b=await r.json().catch(()=>({}));if(!r.ok)throw new Error('https://www.googleapis.com/calendar/v3/calendars/primary '+r.status+': '+JSON.stringify(b).slice(0,300));return b};
export default{tools:{
 list:({max=10},c)=>call(c,`/events?maxResults=${max}&singleEvents=true&orderBy=startTime&timeMin=${new Date().toISOString()}`),
 create:(a,c)=>call(c,'/events',{method:'POST',body:JSON.stringify(a)}),
 delete:({id},c)=>call(c,`/events/${encodeURIComponent(id)}`,{method:'DELETE'})}};
