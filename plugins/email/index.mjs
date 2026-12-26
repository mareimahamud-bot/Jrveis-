// Email plugin: send via Resend API, read via Gmail API. No fake success:
// unconfigured provider = explicit error. Send requires approval (manifest).
const gmail = async (ctx, path) => {
  const t = ctx.env.GMAIL_ACCESS_TOKEN;
  if (!t) throw new Error('GMAIL_ACCESS_TOKEN not configured');
  const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me'+path,
    { headers:{ authorization:`Bearer ${t}` } });
  if (!r.ok) throw new Error(`Gmail API ${r.status}`);
  return r.json();
};
export default { tools: {
  status: async (_a, ctx) => ({ send: ctx.env.RESEND_API_KEY ? 'resend' : 'not-configured',
    from: ctx.env.EMAIL_FROM || null, read: ctx.env.GMAIL_ACCESS_TOKEN ? 'gmail' : 'not-configured' }),
  send: async ({ to, subject, text, html }, ctx) => {
    if (!ctx.env.RESEND_API_KEY) throw new Error('RESEND_API_KEY not configured');
    if (!to || !subject || (!text && !html)) throw new Error('to, subject, text/html required');
    const r = await fetch('https://api.resend.com/emails', { method:'POST',
      headers:{ authorization:`Bearer ${ctx.env.RESEND_API_KEY}`, 'content-type':'application/json' },
      body: JSON.stringify({ from: ctx.env.EMAIL_FROM || 'JRVEIS <onboarding@resend.dev>',
        to: Array.isArray(to)?to:[to], subject, text, html }) });
    const body = await r.json().catch(()=>({}));
    if (!r.ok) throw new Error(`Resend ${r.status}: ${JSON.stringify(body).slice(0,300)}`);
    return { sent:true, id: body.id };
  },
  list: async ({ max=10, query='' }, ctx) =>
    gmail(ctx, `/messages?maxResults=${Math.min(max,50)}${query?'&q='+encodeURIComponent(query):''}`),
  read: async ({ id }, ctx) => gmail(ctx, `/messages/${encodeURIComponent(id)}?format=full`),
}};
