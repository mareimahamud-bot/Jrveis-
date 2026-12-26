const tok=c=>{const t=c.env.NOTION_TOKEN;if(!t)throw new Error('NOTION_TOKEN not configured — connect in Plugin Store');return t};
const call=async(c,path,opt={})=>{const r=await fetch('https://api.notion.com/v1'+path,{...opt,headers:{authorization:'Bearer '+tok(c),'Notion-Version':'2022-06-28','content-type':'application/json'}});
const b=await r.json().catch(()=>({}));if(!r.ok)throw new Error('Notion '+r.status);return b};
export default{tools:{search:({query=''},c)=>call(c,'/search',{method:'POST',body:JSON.stringify({query})}),
create:(a,c)=>call(c,'/pages',{method:'POST',body:JSON.stringify(a)})}};
