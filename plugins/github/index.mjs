const tok=c=>{const t=c.env.GITHUB_TOKEN;if(!t)throw new Error('GITHUB_TOKEN not configured — connect account in Plugin Store');return t};
const call=async(c,path,opt={})=>{const r=await fetch('https://api.github.com'+path,{...opt,headers:{authorization:'Bearer '+tok(c),'content-type':'application/json',...(opt.headers||{})}});
const b=await r.json().catch(()=>({}));if(!r.ok)throw new Error('https://api.github.com '+r.status+': '+JSON.stringify(b).slice(0,300));return b};
export default{tools:{
 repos:({max=20},c)=>call(c,`/user/repos?per_page=${max}&sort=updated`),
 issues:({owner,repo},c)=>call(c,`/repos/${owner}/${repo}/issues?state=open`),
 'create-issue':({owner,repo,title,body},c)=>call(c,`/repos/${owner}/${repo}/issues`,{method:'POST',body:JSON.stringify({title,body})})}};
