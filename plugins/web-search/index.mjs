export default{tools:{search:async({query})=>{
 const r=await fetch('https://html.duckduckgo.com/html/?q='+encodeURIComponent(query));
 const h=await r.text();return{results:[...h.matchAll(/result__a[^>]*>([^<]+)</g)].slice(0,10).map(m=>m[1])}}}};
