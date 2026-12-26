// Browser plugin: real fetch/extract/search with zero deps; screenshot/click
// use Playwright only if installed on the machine (npm i playwright + browsers).
const strip = (h) => h.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ')
  .replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
async function playwright() {
  try { return await import('playwright'); }
  catch { throw new Error('Playwright not installed: npm i playwright && npx playwright install chromium'); }
}
export default { tools: {
  fetch: async ({ url }) => {
    if (!/^https?:\/\//.test(url||'')) throw new Error('url must be http(s)');
    const r = await fetch(url, { headers:{'user-agent':'JRVEIS-Browser/1.0'}, redirect:'follow' });
    const html = await r.text();
    const title = (html.match(/<title[^>]*>([^<]*)<\/title>/i)||[])[1] || '';
    return { url: r.url, status: r.status, title: title.trim(), text: strip(html).slice(0,20000) };
  },
  search: async ({ query }) => {
    const r = await fetch('https://html.duckduckgo.com/html/?q='+encodeURIComponent(query),
      { headers:{'user-agent':'Mozilla/5.0'} });
    const html = await r.text(); const out=[];
    for (const m of html.matchAll(/result__a" href="([^"]+)"[^>]*>([^<]+)</g))
      out.push({ title: strip(m[2]), url: m[1] });
    return { query, results: out.slice(0,10) };
  },
  screenshot: async ({ url }) => {
    const pw = await playwright(); const b = await pw.chromium.launch();
    try { const p = await b.newPage(); await p.goto(url,{waitUntil:'domcontentloaded'});
      const buf = await p.screenshot(); return { url, pngBase64: buf.toString('base64') }; }
    finally { await b.close(); }
  },
  click: async ({ url, selector }) => {
    const pw = await playwright(); const b = await pw.chromium.launch();
    try { const p = await b.newPage(); await p.goto(url,{waitUntil:'domcontentloaded'});
      await p.click(selector); await p.waitForTimeout(1000);
      return { url: p.url(), title: await p.title(), text: strip(await p.content()).slice(0,10000) }; }
    finally { await b.close(); }
  },
}};
