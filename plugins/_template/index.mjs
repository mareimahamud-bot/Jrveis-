// Copy this folder to plugins/<your-id>/, edit plugin.json (id must match folder), implement tools.
export default { async activate(ctx){ ctx.log('activated'); },
 tools:{ /* example: async (args, ctx) => ({ ok:true }) */ }, hooks:{} };
