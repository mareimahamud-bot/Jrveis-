const tok=c=>{const t=c.env.GOOGLE_DRIVE_ACCESS_TOKEN;if(!t)throw new Error('GOOGLE_DRIVE_ACCESS_TOKEN not configured — connect account in Plugin Store');return t};
const call=async(c,path,opt={})=>{const r=await fetch('https://www.googleapis.com/drive/v3'+path,{...opt,headers:{authorization:'Bearer '+tok(c),'content-type':'application/json',...(opt.headers||{})}});
const b=await r.json().catch(()=>({}));if(!r.ok)throw new Error('https://www.googleapis.com/drive/v3 '+r.status+': '+JSON.stringify(b).slice(0,300));return b};
export default{tools:{
 search:({q='',max=10},c)=>call(c,`/files?pageSize=${max}&q=${encodeURIComponent(q?`name contains '${q}'`:'trashed=false')}`),
 read:({id},c)=>call(c,`/files/${encodeURIComponent(id)}?fields=id,name,mimeType,modifiedTime,size,webViewLink`),
 create:(a,c)=>call(c,'/files',{method:'POST',body:JSON.stringify(a)})}};
