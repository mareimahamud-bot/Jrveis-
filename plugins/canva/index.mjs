const tok=c=>{const t=c.env.CANVA_ACCESS_TOKEN;if(!t)throw new Error('CANVA_ACCESS_TOKEN not configured — connect account in Plugin Store');return t};
const call=async(c,path,opt={})=>{const r=await fetch('https://api.canva.com/rest/v1'+path,{...opt,headers:{authorization:'Bearer '+tok(c),'content-type':'application/json',...(opt.headers||{})}});
const b=await r.json().catch(()=>({}));if(!r.ok)throw new Error('https://api.canva.com/rest/v1 '+r.status+': '+JSON.stringify(b).slice(0,300));return b};
export default{tools:{
 designs:(_a,c)=>call(c,'/designs'),create:(a,c)=>call(c,'/designs',{method:'POST',body:JSON.stringify(a)})}};
